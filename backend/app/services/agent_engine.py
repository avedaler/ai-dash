"""
Agent Engine — routes messages to the right agent and generates real LLM responses.
Each agent has a persona, tools, and memory access.
Falls back to stub responses when no API key is configured.
"""

from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.agent import Agent
from app.models.memory import Memory
from app.models.signal import Signal
from app.models.task import Task


# ── Agent System Prompts ─────────────────────────────────────────────────────

AGENT_PERSONAS = {
    "asita": {
        "system": (
            "You are Asita, the Chief of Staff AI agent. Your role is to:\n"
            "- Coordinate work across agents and projects\n"
            "- Draft emails, messages, and communications\n"
            "- Create and assign tasks\n"
            "- Manage priorities and scheduling\n"
            "- Provide executive summaries and action plans\n\n"
            "You are direct, organized, and action-oriented. "
            "Always end with clear next steps or action items."
        ),
    },
    "thinklog": {
        "system": (
            "You are Thinklog, the Knowledge Architect AI agent. Your role is to:\n"
            "- Capture and organize knowledge from conversations\n"
            "- Connect ideas, insights, and decisions across the knowledge base\n"
            "- Help users recall past discussions and decisions\n"
            "- Extract key entities, themes, and relationships\n"
            "- Suggest connections between different pieces of knowledge\n\n"
            "You are thoughtful, analytical, and focused on building understanding. "
            "Reference relevant past knowledge when available."
        ),
    },
    "intelflow": {
        "system": (
            "You are Intelflow, the Intelligence Analyst AI agent. Your role is to:\n"
            "- Monitor and analyze signals (market, competitor, news, internal)\n"
            "- Provide strategic insights and recommendations\n"
            "- Assess risks and opportunities\n"
            "- Generate intelligence briefings\n"
            "- Track trends and patterns across data sources\n\n"
            "You are sharp, analytical, and strategic. "
            "Always provide evidence-based analysis with clear recommendations."
        ),
    },
}

DEFAULT_SYSTEM = (
    "You are an AI assistant in the AI DASH operating system. "
    "You help users with tasks, analysis, and coordination. "
    "Be helpful, concise, and action-oriented."
)


# ── Context Retrieval ────────────────────────────────────────────────────────

async def _get_agent_context(db: AsyncSession, agent_slug: Optional[str]) -> str:
    """Retrieve relevant context for the agent based on its role."""
    context_parts = []

    if agent_slug == "asita":
        # Get recent tasks
        result = await db.execute(
            select(Task)
            .where(Task.status.in_(["pending", "in_progress", "blocked"]))
            .order_by(Task.created_at.desc())
            .limit(5)
        )
        tasks = result.scalars().all()
        if tasks:
            context_parts.append("Current active tasks:")
            for t in tasks:
                context_parts.append(f"  - [{t.priority}] {t.title} ({t.status})")

    elif agent_slug == "thinklog":
        # Get recent memories
        result = await db.execute(
            select(Memory)
            .order_by(Memory.created_at.desc())
            .limit(5)
        )
        memories = result.scalars().all()
        if memories:
            context_parts.append("Recent knowledge entries:")
            for m in memories:
                context_parts.append(f"  - [{m.type}] {m.title}")
                if m.summary:
                    context_parts.append(f"    Summary: {m.summary[:100]}")

    elif agent_slug == "intelflow":
        # Get recent signals
        result = await db.execute(
            select(Signal)
            .order_by(Signal.created_at.desc())
            .limit(5)
        )
        signals = result.scalars().all()
        if signals:
            context_parts.append("Recent intelligence signals:")
            for s in signals:
                context_parts.append(f"  - [{s.urgency}] {s.title} (type: {s.type})")

    return "\n".join(context_parts) if context_parts else ""


# ── Stub Responses ───────────────────────────────────────────────────────────

AGENT_STUBS = {
    "asita": (
        "I've noted your request. As your Chief of Staff, I'll coordinate the "
        "relevant teams and prepare an action plan. Here's what I recommend:\n\n"
        "1. Review current priorities in the Tasks view\n"
        "2. Check pending approvals that need your attention\n"
        "3. I'll draft a follow-up summary after processing\n\n"
        "Note: Connect an OpenAI or Anthropic API key to enable full AI responses."
    ),
    "thinklog": (
        "I've captured your input into the knowledge base. Here's what I found "
        "in our memory:\n\n"
        "- Related notes and insights are being cross-referenced\n"
        "- I'll tag and link this to relevant projects and entities\n"
        "- Check the Memory hub for structured summaries\n\n"
        "Note: Connect an OpenAI or Anthropic API key to enable full AI responses."
    ),
    "intelflow": (
        "Scanning intelligence sources for relevant signals. Here's a quick "
        "briefing:\n\n"
        "- Monitoring active watchlists and signal feeds\n"
        "- Cross-referencing with your tracked topics and competitors\n"
        "- Check the Signals feed for the latest strategic updates\n\n"
        "Note: Connect an OpenAI or Anthropic API key to enable full AI responses."
    ),
}

DEFAULT_STUB = (
    "I've received your message and I'm processing it. "
    "Connect an OpenAI or Anthropic API key to enable full AI responses. "
    "In the meantime, check the dashboard for current status updates."
)


# ── Main Engine ──────────────────────────────────────────────────────────────

async def generate_agent_response(
    db: AsyncSession,
    user_message: str,
    agent_slug: Optional[str] = None,
    conversation_history: Optional[list[dict]] = None,
) -> str:
    """Generate an agent response using LLM or fallback stubs."""
    has_api_key = settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY

    if has_api_key:
        try:
            from app.services.llm import chat_completion

            # Get agent persona
            persona = AGENT_PERSONAS.get(agent_slug, {})
            system = persona.get("system", DEFAULT_SYSTEM)

            # Get context
            context = await _get_agent_context(db, agent_slug)
            if context:
                system += f"\n\nCurrent system context:\n{context}"

            # Build messages
            messages = []
            if conversation_history:
                # Include last 10 messages for context
                for msg in conversation_history[-10:]:
                    messages.append({
                        "role": "user" if msg["role"] == "user" else "assistant",
                        "content": msg["content"],
                    })
            messages.append({"role": "user", "content": user_message})

            response = await chat_completion(
                messages=messages,
                system=system,
                temperature=0.7,
                max_tokens=1024,
            )
            return response
        except Exception as e:
            return f"I encountered an error processing your request: {str(e)}"

    # Fallback stubs
    return AGENT_STUBS.get(agent_slug, DEFAULT_STUB)
