from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.prediction import Prediction
from app.models.user import User
from app.schemas.schemas import (
    PaginatedResponse,
    PredictionCreate,
    PredictionResponse,
    PredictionUpdate,
)

router = APIRouter(prefix="/predictions", tags=["predictions"])


@router.get("", response_model=PaginatedResponse)
async def list_predictions(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    scope: Optional[str] = None,
    urgency: Optional[str] = None,
    review_cadence: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = select(Prediction)
    count_query = select(func.count()).select_from(Prediction)

    if status:
        query = query.where(Prediction.status == status)
        count_query = count_query.where(Prediction.status == status)
    if scope:
        query = query.where(Prediction.scope == scope)
        count_query = count_query.where(Prediction.scope == scope)
    if urgency:
        query = query.where(Prediction.urgency == urgency)
        count_query = count_query.where(Prediction.urgency == urgency)
    if review_cadence:
        query = query.where(Prediction.review_cadence == review_cadence)
        count_query = count_query.where(Prediction.review_cadence == review_cadence)

    total = (await db.execute(count_query)).scalar() or 0
    result = await db.execute(
        query.order_by(Prediction.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    items = result.scalars().all()
    return PaginatedResponse(
        items=[PredictionResponse.model_validate(i) for i in items],
        total=total,
        page=page,
        per_page=per_page,
    )


@router.get("/{prediction_id}", response_model=PredictionResponse)
async def get_prediction(
    prediction_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Prediction).where(Prediction.id == prediction_id)
    )
    prediction = result.scalar_one_or_none()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
    return prediction


@router.post("", response_model=PredictionResponse, status_code=201)
async def create_prediction(
    body: PredictionCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    prediction = Prediction(
        question=body.question,
        time_horizon=body.time_horizon,
        scope=body.scope,
        success_condition=body.success_condition,
        base_rate=body.base_rate,
        status=body.status,
        bull_case=body.bull_case,
        base_case=body.base_case,
        bear_case=body.bear_case,
        prob_bull=body.prob_bull,
        prob_base=body.prob_base,
        prob_bear=body.prob_bear,
        key_drivers=body.key_drivers,
        leading_signals=body.leading_signals,
        confirmation_triggers=body.confirmation_triggers,
        invalidation_triggers=body.invalidation_triggers,
        hidden_assumption=body.hidden_assumption,
        strongest_counterargument=body.strongest_counterargument,
        decision_implication=body.decision_implication,
        urgency=body.urgency,
        next_review_at=body.next_review_at,
        review_cadence=body.review_cadence,
        project_id=body.project_id,
        agent_id=body.agent_id,
        metadata_=body.metadata,
    )
    db.add(prediction)
    await db.commit()
    await db.refresh(prediction)
    return prediction


@router.patch("/{prediction_id}", response_model=PredictionResponse)
async def update_prediction(
    prediction_id: str,
    body: PredictionUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Prediction).where(Prediction.id == prediction_id)
    )
    prediction = result.scalar_one_or_none()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")

    update_data = body.model_dump(exclude_unset=True)
    if "metadata" in update_data:
        update_data["metadata_"] = update_data.pop("metadata")
    for key, value in update_data.items():
        setattr(prediction, key, value)

    await db.commit()
    await db.refresh(prediction)
    return prediction


@router.delete("/{prediction_id}", status_code=204)
async def delete_prediction(
    prediction_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Prediction).where(Prediction.id == prediction_id)
    )
    prediction = result.scalar_one_or_none()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
    await db.delete(prediction)
    await db.commit()
