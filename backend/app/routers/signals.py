from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.signal import Signal
from app.models.user import User
from app.schemas.schemas import (
    PaginatedResponse,
    SignalCreate,
    SignalResponse,
    SignalUpdate,
)

router = APIRouter(prefix="/signals", tags=["signals"])


@router.get("", response_model=PaginatedResponse)
async def list_signals(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    type: Optional[str] = None,
    urgency: Optional[str] = None,
    read: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = select(Signal)
    count_query = select(func.count()).select_from(Signal)

    if type:
        query = query.where(Signal.type == type)
        count_query = count_query.where(Signal.type == type)
    if urgency:
        query = query.where(Signal.urgency == urgency)
        count_query = count_query.where(Signal.urgency == urgency)
    if read is not None:
        query = query.where(Signal.read == read)
        count_query = count_query.where(Signal.read == read)

    total = (await db.execute(count_query)).scalar() or 0
    result = await db.execute(
        query.order_by(Signal.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    items = result.scalars().all()
    return PaginatedResponse(
        items=[SignalResponse.model_validate(i) for i in items],
        total=total,
        page=page,
        per_page=per_page,
    )


@router.post("", response_model=SignalResponse, status_code=201)
async def create_signal(
    body: SignalCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    signal = Signal(
        type=body.type,
        title=body.title,
        summary=body.summary,
        source=body.source,
        urgency=body.urgency,
        project_id=body.project_id,
        agent_id=body.agent_id,
        metadata_=body.metadata,
        read=body.read,
    )
    db.add(signal)
    await db.commit()
    await db.refresh(signal)
    return signal


@router.patch("/{signal_id}", response_model=SignalResponse)
async def update_signal(
    signal_id: str,
    body: SignalUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(select(Signal).where(Signal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(status_code=404, detail="Signal not found")

    update_data = body.model_dump(exclude_unset=True)
    if "metadata" in update_data:
        update_data["metadata_"] = update_data.pop("metadata")
    for key, value in update_data.items():
        setattr(signal, key, value)

    await db.commit()
    await db.refresh(signal)
    return signal


@router.delete("/{signal_id}", status_code=204)
async def delete_signal(
    signal_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(select(Signal).where(Signal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(status_code=404, detail="Signal not found")
    await db.delete(signal)
    await db.commit()
