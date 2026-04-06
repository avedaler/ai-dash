from sqlalchemy import ForeignKey, Float, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin


class MemoryEntityLink(TimestampMixin, Base):
    """Links a memory item to an extracted entity with a relevance score."""
    __tablename__ = "memory_entity_links"

    memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), nullable=False
    )
    entity_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    relevance: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
