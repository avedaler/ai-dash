from app.models.user import User
from app.models.agent import Agent
from app.models.project import Project
from app.models.task import Task
from app.models.workflow import Workflow
from app.models.memory import Memory
from app.models.memory_chunk import MemoryChunk
from app.models.memory_entity_link import MemoryEntityLink
from app.models.document import Document
from app.models.signal import Signal
from app.models.decision import Decision
from app.models.entity import Entity
from app.models.approval import Approval
from app.models.chat import ChatMessage
from app.models.prediction import Prediction

# Used by database.init_db to ensure all models are loaded before create_all
_all_models = [
    User, Agent, Project, Task, Workflow, Memory, MemoryChunk,
    MemoryEntityLink, Document, Signal, Decision, Entity, Approval, ChatMessage,
    Prediction,
]

__all__ = [
    "User", "Agent", "Project", "Task", "Workflow", "Memory", "MemoryChunk",
    "MemoryEntityLink", "Document", "Signal", "Decision", "Entity", "Approval",
    "ChatMessage", "Prediction",
]
