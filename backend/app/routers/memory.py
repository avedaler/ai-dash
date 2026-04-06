import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.memory import Memory
from app.models.memory_chunk import MemoryChunk
from app.models.memory_entity_link import MemoryEntityLink
from app.models.entity import Entity
from app.models.user import User
from app.schemas.schemas import MemoryCreate, MemoryResponse, MemoryUpdate

router = APIRouter(prefix="/memory", tags=["memory"])


class MemorySearchRequest(BaseModel):
    query: str
    limit: int = 10
    project_id: Optional[str] = None


@router.get("", response_model=list[MemoryResponse])
async def list_memories(
    search: Optional[str] = None,
    type: Optional[str] = None,
    project_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = select(Memory)
    if type:
        query = query.where(Memory.type == type)
    if project_id:
        query = query.where(Memory.project_id == project_id)
    if search:
        query = query.where(
            or_(
                Memory.title.ilike(f"%{search}%"),
                Memory.content.ilike(f"%{search}%"),
            )
        )
    result = await db.execute(query.order_by(Memory.created_at.desc()))
    return result.scalars().all()


@router.get("/{memory_id}", response_model=MemoryResponse)
async def get_memory(
    memory_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(select(Memory).where(Memory.id == memory_id))
    memory = result.scalar_one_or_none()
    if not memory:
        raise HTTPException(status_code=404, detail="Memory not found")
    return memory


@router.post("", response_model=MemoryResponse, status_code=201)
async def create_memory(
    body: MemoryCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    memory = Memory(
        type=body.type,
        title=body.title,
        content=body.content,
        source_agent_id=body.source_agent_id,
        project_id=body.project_id,
        tags=body.tags,
        metadata_=body.metadata,
    )
    db.add(memory)
    await db.commit()
    await db.refresh(memory)
    return memory


@router.put("/{memory_id}", response_model=MemoryResponse)
async def update_memory(
    memory_id: str,
    body: MemoryUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(select(Memory).where(Memory.id == memory_id))
    memory = result.scalar_one_or_none()
    if not memory:
        raise HTTPException(status_code=404, detail="Memory not found")

    update_data = body.model_dump(exclude_unset=True)
    if "metadata" in update_data:
        update_data["metadata_"] = update_data.pop("metadata")
    for key, value in update_data.items():
        setattr(memory, key, value)

    await db.commit()
    await db.refresh(memory)
    return memory


@router.delete("/{memory_id}", status_code=204)
async def delete_memory(
    memory_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(select(Memory).where(Memory.id == memory_id))
    memory = result.scalar_one_or_none()
    if not memory:
        raise HTTPException(status_code=404, detail="Memory not found")
    await db.delete(memory)
    await db.commit()


# ── Vector Search ────────────────────────────────────────────────────────────

@router.post("/search", response_model=list[MemoryResponse])
async def search_memories(
    body: MemorySearchRequest,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """Semantic search across memories using embeddings.
    Falls back to keyword search if no embeddings are available."""
    from app.config import settings

    # Try vector search first
    if settings.OPENAI_API_KEY:
        try:
            from app.services.llm import generate_embedding
            query_embedding = await generate_embedding(body.query)

            # Get all chunks with embeddings and compute cosine similarity in Python
            # (For production with pgvector, this would use SQL-level vector ops)
            chunk_query = select(MemoryChunk).where(
                MemoryChunk.embedding_json.isnot(None)
            )
            result = await db.execute(chunk_query)
            chunks = result.scalars().all()

            if chunks:
                # Compute similarities
                scored = []
                for chunk in chunks:
                    chunk_emb = json.loads(chunk.embedding_json)
                    similarity = _cosine_similarity(query_embedding, chunk_emb)
                    scored.append((chunk.memory_id, similarity))

                # Sort by similarity, get unique memory IDs
                scored.sort(key=lambda x: x[1], reverse=True)
                seen = set()
                memory_ids = []
                for mid, score in scored:
                    if mid not in seen:
                        seen.add(mid)
                        memory_ids.append(mid)
                    if len(memory_ids) >= body.limit:
                        break

                if memory_ids:
                    # Filter by project if specified
                    mem_query = select(Memory).where(Memory.id.in_(memory_ids))
                    if body.project_id:
                        mem_query = mem_query.where(Memory.project_id == body.project_id)
                    result = await db.execute(mem_query)
                    memories = result.scalars().all()
                    # Re-sort by the similarity order
                    id_order = {mid: i for i, mid in enumerate(memory_ids)}
                    memories.sort(key=lambda m: id_order.get(m.id, 999))
                    return memories
        except Exception:
            pass

    # Fallback: keyword search
    query = select(Memory).where(
        or_(
            Memory.title.ilike(f"%{body.query}%"),
            Memory.content.ilike(f"%{body.query}%"),
            Memory.summary.ilike(f"%{body.query}%"),
        )
    )
    if body.project_id:
        query = query.where(Memory.project_id == body.project_id)
    query = query.order_by(Memory.created_at.desc()).limit(body.limit)
    result = await db.execute(query)
    return result.scalars().all()


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    """Compute cosine similarity between two vectors."""
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = sum(x * x for x in a) ** 0.5
    norm_b = sum(x * x for x in b) ** 0.5
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)
