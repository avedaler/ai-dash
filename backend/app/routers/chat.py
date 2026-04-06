import re
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.agent import Agent
from app.models.chat import ChatMessage
from app.models.user import User
from app.schemas.schemas import ChatMessageCreate, ChatMessageResponse
from app.services.agent_engine import generate_agent_response
from app.services.memory_pipeline import process_memory
from app.services import redis_service

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/messages", response_model=list[ChatMessageResponse], status_code=201)
async def send_message(
    body: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation_id = body.conversation_id or str(uuid.uuid4())

    # Detect @agent mentions in the message
    mention_match = re.search(r"@(\w+)", body.content)
    agent_id = body.agent_id
    agent_slug = None

    if mention_match and not agent_id:
        slug = mention_match.group(1).lower()
        result = await db.execute(
            select(Agent).where(Agent.slug == slug)
        )
        agent = result.scalar_one_or_none()
        if agent:
            agent_id = agent.id
            agent_slug = agent.slug

    # Save the user message
    user_msg = ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=body.content,
    )
    db.add(user_msg)
    await db.flush()

    # Get conversation history for context
    history_result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.asc())
    )
    history = [
        {"role": m.role, "content": m.content}
        for m in history_result.scalars().all()
    ]

    # Generate agent response using real LLM or stubs
    response_text = await generate_agent_response(
        db=db,
        user_message=body.content,
        agent_slug=agent_slug,
        conversation_history=history,
    )

    agent_msg = ChatMessage(
        conversation_id=conversation_id,
        role="agent",
        agent_id=agent_id,
        content=response_text,
        metadata_={"agent_slug": agent_slug},
    )
    db.add(agent_msg)

    await db.commit()
    await db.refresh(user_msg)
    await db.refresh(agent_msg)

    # Save conversation into memory (async, non-blocking)
    try:
        await redis_service.publish_event("aidash:events", {
            "type": "chat_message",
            "conversation_id": conversation_id,
            "agent_slug": agent_slug,
        })
    except Exception:
        pass

    return [user_msg, agent_msg]


@router.get("/messages", response_model=list[ChatMessageResponse])
async def list_messages(
    conversation_id: str = Query(...),
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.asc())
    )
    return result.scalars().all()
