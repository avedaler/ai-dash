from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


# ── Auth ──────────────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    email: str
    name: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    avatar_url: Optional[str] = None
    role: str
    settings: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Agent ─────────────────────────────────────────────────────────────────────
class AgentCreate(BaseModel):
    slug: str
    name: str
    description: Optional[str] = None
    role: Optional[str] = None
    status: str = "active"
    tools: Optional[List[Any]] = None
    config: Optional[Dict[str, Any]] = None
    icon_url: Optional[str] = None


class AgentResponse(BaseModel):
    id: str
    slug: str
    name: str
    description: Optional[str] = None
    role: Optional[str] = None
    status: str
    tools: Optional[List[Any]] = None
    config: Optional[Dict[str, Any]] = None
    icon_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Project ───────────────────────────────────────────────────────────────────
class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    status: str = "active"


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    status: str
    owner_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Task ──────────────────────────────────────────────────────────────────────
class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    status: str = "pending"
    priority: str = "medium"
    assigned_agent_id: Optional[str] = None
    assigned_user_id: Optional[str] = None
    project_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    due_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_agent_id: Optional[str] = None
    assigned_user_id: Optional[str] = None
    project_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    due_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = None


class TaskResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    status: str
    priority: str
    assigned_agent_id: Optional[str] = None
    assigned_user_id: Optional[str] = None
    project_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    due_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = Field(default=None, validation_alias="metadata_")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


# ── Workflow ──────────────────────────────────────────────────────────────────
class WorkflowCreate(BaseModel):
    name: str
    description: Optional[str] = None
    status: str = "draft"
    steps: Optional[List[Any]] = None
    current_step: int = 0
    project_id: Optional[str] = None


class WorkflowUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    steps: Optional[List[Any]] = None
    current_step: Optional[int] = None
    project_id: Optional[str] = None


class WorkflowResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    status: str
    steps: Optional[List[Any]] = None
    current_step: int
    project_id: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Memory ────────────────────────────────────────────────────────────────────
class MemoryCreate(BaseModel):
    type: str
    title: str
    content: Optional[str] = None
    source_agent_id: Optional[str] = None
    project_id: Optional[str] = None
    tags: Optional[List[str]] = None
    metadata: Optional[Dict[str, Any]] = None


class MemoryUpdate(BaseModel):
    type: Optional[str] = None
    title: Optional[str] = None
    content: Optional[str] = None
    source_agent_id: Optional[str] = None
    project_id: Optional[str] = None
    tags: Optional[List[str]] = None
    metadata: Optional[Dict[str, Any]] = None


class MemoryResponse(BaseModel):
    id: str
    type: str
    title: str
    content: Optional[str] = None
    summary: Optional[str] = None
    source: Optional[str] = None
    source_agent_id: Optional[str] = None
    project_id: Optional[str] = None
    tags: Optional[List[str]] = None
    metadata: Optional[Dict[str, Any]] = Field(default=None, validation_alias="metadata_")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


# ── Signal ────────────────────────────────────────────────────────────────────
class SignalCreate(BaseModel):
    type: str
    title: str
    summary: Optional[str] = None
    source: Optional[str] = None
    urgency: str = "medium"
    project_id: Optional[str] = None
    agent_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    read: bool = False


class SignalUpdate(BaseModel):
    type: Optional[str] = None
    title: Optional[str] = None
    summary: Optional[str] = None
    source: Optional[str] = None
    urgency: Optional[str] = None
    read: Optional[bool] = None
    metadata: Optional[Dict[str, Any]] = None


class SignalResponse(BaseModel):
    id: str
    type: str
    title: str
    summary: Optional[str] = None
    source: Optional[str] = None
    urgency: str
    project_id: Optional[str] = None
    agent_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = Field(default=None, validation_alias="metadata_")
    read: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


# ── Prediction ───────────────────────────────────────────────────────────────
class PredictionCreate(BaseModel):
    question: str
    time_horizon: str
    scope: str
    success_condition: Optional[str] = None
    base_rate: Optional[str] = None
    status: str = "active"
    bull_case: Optional[str] = None
    base_case: Optional[str] = None
    bear_case: Optional[str] = None
    prob_bull: Optional[float] = None
    prob_base: Optional[float] = None
    prob_bear: Optional[float] = None
    key_drivers: Optional[List[str]] = None
    leading_signals: Optional[List[str]] = None
    confirmation_triggers: Optional[List[str]] = None
    invalidation_triggers: Optional[List[str]] = None
    hidden_assumption: Optional[str] = None
    strongest_counterargument: Optional[str] = None
    decision_implication: Optional[str] = None
    urgency: str = "medium"
    next_review_at: Optional[datetime] = None
    review_cadence: Optional[str] = None
    project_id: Optional[str] = None
    agent_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class PredictionUpdate(BaseModel):
    question: Optional[str] = None
    time_horizon: Optional[str] = None
    scope: Optional[str] = None
    success_condition: Optional[str] = None
    base_rate: Optional[str] = None
    status: Optional[str] = None
    bull_case: Optional[str] = None
    base_case: Optional[str] = None
    bear_case: Optional[str] = None
    prob_bull: Optional[float] = None
    prob_base: Optional[float] = None
    prob_bear: Optional[float] = None
    key_drivers: Optional[List[str]] = None
    leading_signals: Optional[List[str]] = None
    confirmation_triggers: Optional[List[str]] = None
    invalidation_triggers: Optional[List[str]] = None
    hidden_assumption: Optional[str] = None
    strongest_counterargument: Optional[str] = None
    decision_implication: Optional[str] = None
    urgency: Optional[str] = None
    next_review_at: Optional[datetime] = None
    review_cadence: Optional[str] = None
    actual_outcome: Optional[str] = None
    resolved_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = None


class PredictionResponse(BaseModel):
    id: str
    question: str
    time_horizon: str
    scope: str
    success_condition: Optional[str] = None
    base_rate: Optional[str] = None
    status: str
    bull_case: Optional[str] = None
    base_case: Optional[str] = None
    bear_case: Optional[str] = None
    prob_bull: Optional[float] = None
    prob_base: Optional[float] = None
    prob_bear: Optional[float] = None
    key_drivers: Optional[List[str]] = None
    leading_signals: Optional[List[str]] = None
    confirmation_triggers: Optional[List[str]] = None
    invalidation_triggers: Optional[List[str]] = None
    hidden_assumption: Optional[str] = None
    strongest_counterargument: Optional[str] = None
    decision_implication: Optional[str] = None
    urgency: str
    next_review_at: Optional[datetime] = None
    review_cadence: Optional[str] = None
    actual_outcome: Optional[str] = None
    resolved_at: Optional[datetime] = None
    project_id: Optional[str] = None
    agent_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = Field(default=None, validation_alias="metadata_")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


# ── Chat ──────────────────────────────────────────────────────────────────────
class ChatMessageCreate(BaseModel):
    conversation_id: Optional[str] = None
    content: str
    agent_id: Optional[str] = None


class ChatMessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    agent_id: Optional[str] = None
    content: str
    metadata: Optional[Dict[str, Any]] = Field(default=None, validation_alias="metadata_")
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


# ── Approval ──────────────────────────────────────────────────────────────────
class ApprovalResolve(BaseModel):
    status: str  # approved / rejected
    notes: Optional[str] = None


class ApprovalResponse(BaseModel):
    id: str
    type: str
    reference_id: str
    requested_by_agent: Optional[str] = None
    assigned_to_user: Optional[str] = None
    status: str
    notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Dashboard ─────────────────────────────────────────────────────────────────
class DashboardSummary(BaseModel):
    total_agents: int
    active_agents: int
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    done_tasks: int
    total_signals: int
    unread_signals: int
    total_projects: int
    active_projects: int
    pending_approvals: int
    total_memories: int
    total_workflows: int
    total_predictions: int
    active_predictions: int


# ── Pagination ────────────────────────────────────────────────────────────────
class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    per_page: int
