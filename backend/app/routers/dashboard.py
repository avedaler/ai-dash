from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.agent import Agent
from app.models.approval import Approval
from app.models.memory import Memory
from app.models.project import Project
from app.models.prediction import Prediction
from app.models.signal import Signal
from app.models.task import Task
from app.models.user import User
from app.models.workflow import Workflow
from app.schemas.schemas import DashboardSummary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
async def dashboard_summary(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    async def _count(model, *filters):
        q = select(func.count()).select_from(model)
        for f in filters:
            q = q.where(f)
        return (await db.execute(q)).scalar() or 0

    return DashboardSummary(
        total_agents=await _count(Agent),
        active_agents=await _count(Agent, Agent.status == "active"),
        total_tasks=await _count(Task),
        pending_tasks=await _count(Task, Task.status == "pending"),
        in_progress_tasks=await _count(Task, Task.status == "in_progress"),
        done_tasks=await _count(Task, Task.status == "done"),
        total_signals=await _count(Signal),
        unread_signals=await _count(Signal, Signal.read == False),
        total_projects=await _count(Project),
        active_projects=await _count(Project, Project.status == "active"),
        pending_approvals=await _count(Approval, Approval.status == "pending"),
        total_memories=await _count(Memory),
        total_workflows=await _count(Workflow),
        total_predictions=await _count(Prediction),
        active_predictions=await _count(Prediction, Prediction.status == "active"),
    )
