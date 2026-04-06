from typing import Optional
from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin


class MemoryChunk(TimestampMixin, Base):
    """Chunked and embedded piece of a memory item for vector search."""
    __tablename__ = "memory_chunks"

    memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), nullable=False
    )
    chunk_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    token_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # Embedding stored as JSON list when using SQLite, or pgvector when using PostgreSQL
    embedding_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
