"""
Memory Capture Pipeline
input → normalize → classify → summarize → extract entities → store → embed → link

Works with or without LLM API keys (graceful fallback to basic processing).
"""

import json
import re
import uuid
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.entity import Entity
from app.models.memory import Memory
from app.models.memory_chunk import MemoryChunk
from app.models.memory_entity_link import MemoryEntityLink
from app.services import redis_service


# ── Normalize ────────────────────────────────────────────────────────────────

def normalize_text(text: str) -> str:
    """Clean and normalize input text."""
    text = text.strip()
    # Collapse multiple whitespace/newlines
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text


# ── Classify ─────────────────────────────────────────────────────────────────

CLASSIFY_PROMPT = """Classify this input into exactly one category. Return ONLY the category name.

Categories:
- note: personal thoughts, observations, or general notes
- insight: analytical observations, learnings, or realizations
- decision: choices made, directions set, or commitments
- reference: factual information, links, documentation
- log: activity records, meeting notes, status updates
- task: action items or things to do (extract as task)

Input:
{text}

Category:"""


async def classify_input(text: str) -> str:
    """Classify input into a memory type using LLM or heuristics."""
    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        try:
            from app.services.llm import chat_completion
            result = await chat_completion(
                messages=[{"role": "user", "content": CLASSIFY_PROMPT.format(text=text[:500])}],
                temperature=0.1,
                max_tokens=20,
            )
            category = result.strip().lower().rstrip(".")
            if category in ("note", "insight", "decision", "reference", "log", "task"):
                return category
        except Exception:
            pass

    # Heuristic fallback
    lower = text.lower()
    if any(w in lower for w in ["decided", "decision", "chose", "committed"]):
        return "decision"
    if any(w in lower for w in ["todo", "task", "action item", "need to", "should"]):
        return "task"
    if any(w in lower for w in ["learned", "insight", "realized", "noticed"]):
        return "insight"
    if any(w in lower for w in ["http://", "https://", "reference", "documentation"]):
        return "reference"
    if any(w in lower for w in ["meeting", "call", "update", "status"]):
        return "log"
    return "note"


# ── Summarize ────────────────────────────────────────────────────────────────

SUMMARIZE_PROMPT = """Summarize the following text in 1-2 concise sentences. Focus on the key information.

Text:
{text}

Summary:"""


async def summarize_text(text: str) -> str:
    """Generate a summary using LLM or basic truncation."""
    if len(text) < 200:
        return text

    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        try:
            from app.services.llm import chat_completion
            result = await chat_completion(
                messages=[{"role": "user", "content": SUMMARIZE_PROMPT.format(text=text[:2000])}],
                temperature=0.3,
                max_tokens=150,
            )
            return result.strip()
        except Exception:
            pass

    # Fallback: first 200 chars
    return text[:200].rsplit(" ", 1)[0] + "..."


# ── Extract Entities ─────────────────────────────────────────────────────────

ENTITY_PROMPT = """Extract named entities from this text. Return a JSON array of objects with "type" and "name" fields.

Entity types: person, organization, product, technology, location, concept, event

Text:
{text}

Return ONLY valid JSON array, no other text. Example: [{"type":"person","name":"John"},{"type":"technology","name":"Python"}]"""


async def extract_entities(text: str) -> list[dict]:
    """Extract entities using LLM or basic pattern matching."""
    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        try:
            from app.services.llm import chat_completion
            result = await chat_completion(
                messages=[{"role": "user", "content": ENTITY_PROMPT.format(text=text[:2000])}],
                temperature=0.1,
                max_tokens=500,
            )
            # Parse JSON from response
            result = result.strip()
            if result.startswith("```"):
                result = re.sub(r"```\w*\n?", "", result).strip()
            entities = json.loads(result)
            if isinstance(entities, list):
                return [e for e in entities if "type" in e and "name" in e]
        except Exception:
            pass

    # Fallback: extract capitalized words as potential entities
    entities = []
    words = re.findall(r"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b", text)
    seen = set()
    for w in words:
        if w not in seen and len(w) > 2:
            seen.add(w)
            entities.append({"type": "concept", "name": w})
    return entities[:10]


# ── Generate Title ───────────────────────────────────────────────────────────

TITLE_PROMPT = """Generate a short, descriptive title (5-10 words max) for this text:

{text}

Title:"""


async def generate_title(text: str) -> str:
    """Generate a title using LLM or first line."""
    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        try:
            from app.services.llm import chat_completion
            result = await chat_completion(
                messages=[{"role": "user", "content": TITLE_PROMPT.format(text=text[:500])}],
                temperature=0.3,
                max_tokens=30,
            )
            return result.strip().strip('"')
        except Exception:
            pass

    # Fallback: first line or first 60 chars
    first_line = text.split("\n")[0].strip()
    if len(first_line) > 60:
        first_line = first_line[:60].rsplit(" ", 1)[0] + "..."
    return first_line


# ── Chunk Text ───────────────────────────────────────────────────────────────

def chunk_text(text: str, max_chunk_size: int = 500) -> list[str]:
    """Split text into chunks for embedding. Tries to split on paragraph/sentence boundaries."""
    if len(text) <= max_chunk_size:
        return [text]

    chunks = []
    paragraphs = text.split("\n\n")
    current = ""

    for para in paragraphs:
        if len(current) + len(para) + 2 <= max_chunk_size:
            current = (current + "\n\n" + para).strip()
        else:
            if current:
                chunks.append(current)
            if len(para) > max_chunk_size:
                # Split long paragraphs on sentences
                sentences = re.split(r"(?<=[.!?])\s+", para)
                current = ""
                for sent in sentences:
                    if len(current) + len(sent) + 1 <= max_chunk_size:
                        current = (current + " " + sent).strip()
                    else:
                        if current:
                            chunks.append(current)
                        current = sent
            else:
                current = para

    if current:
        chunks.append(current)

    return chunks


# ── Embed ────────────────────────────────────────────────────────────────────

async def embed_text(text: str) -> Optional[list[float]]:
    """Generate embedding vector. Returns None if no API key."""
    if not settings.OPENAI_API_KEY:
        return None
    try:
        from app.services.llm import generate_embedding
        return await generate_embedding(text)
    except Exception:
        return None


# ── Full Pipeline ────────────────────────────────────────────────────────────

async def process_memory(
    db: AsyncSession,
    content: str,
    source: str = "text",
    title: Optional[str] = None,
    memory_type: Optional[str] = None,
    project_id: Optional[str] = None,
    agent_id: Optional[str] = None,
    tags: Optional[list[str]] = None,
) -> Memory:
    """
    Full memory capture pipeline:
    normalize → classify → summarize → generate title → store →
    chunk → embed → extract entities → link
    """
    # 1. Normalize
    content = normalize_text(content)

    # 2. Classify
    if not memory_type:
        memory_type = await classify_input(content)

    # 3. Summarize
    summary = await summarize_text(content)

    # 4. Generate title
    if not title:
        title = await generate_title(content)

    # 5. Generate embedding for full content
    embedding = await embed_text(content[:8000])

    # 6. Store memory
    memory = Memory(
        type=memory_type,
        title=title,
        content=content,
        summary=summary,
        source=source,
        source_agent_id=agent_id,
        project_id=project_id,
        tags=tags or [],
        embedding_json=json.dumps(embedding) if embedding else None,
    )
    db.add(memory)
    await db.flush()

    # 7. Chunk and embed
    chunks = chunk_text(content)
    for i, chunk_text_content in enumerate(chunks):
        chunk_embedding = await embed_text(chunk_text_content) if len(chunks) > 1 else embedding
        chunk = MemoryChunk(
            memory_id=memory.id,
            chunk_index=i,
            content=chunk_text_content,
            token_count=len(chunk_text_content.split()),
            embedding_json=json.dumps(chunk_embedding) if chunk_embedding else None,
        )
        db.add(chunk)

    # 8. Extract and link entities
    raw_entities = await extract_entities(content)
    for ent_data in raw_entities:
        # Find or create entity
        result = await db.execute(
            select(Entity).where(
                Entity.name == ent_data["name"],
                Entity.type == ent_data["type"],
            )
        )
        entity = result.scalar_one_or_none()
        if not entity:
            entity = Entity(
                type=ent_data["type"],
                name=ent_data["name"],
                project_id=project_id,
            )
            db.add(entity)
            await db.flush()

        # Create link
        link = MemoryEntityLink(
            memory_id=memory.id,
            entity_id=entity.id,
        )
        db.add(link)

    await db.commit()
    await db.refresh(memory)

    # 9. Publish event for workflow triggers
    await redis_service.publish_event("aidash:events", {
        "type": "new_memory",
        "memory_id": memory.id,
        "memory_type": memory_type,
        "title": title,
    })

    return memory
