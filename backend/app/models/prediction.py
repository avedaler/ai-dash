from typing import Optional
from sqlalchemy import Boolean, Float, ForeignKey, JSON, String, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime

from app.database import Base
from app.models.base import TimestampMixin


class Prediction(TimestampMixin, Base):
    __tablename__ = "predictions"

    # Core definition
    question: Mapped[str] = mapped_column(Text, nullable=False)
    time_horizon: Mapped[str] = mapped_column(String(100), nullable=False)
    scope: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # market, regulation, technology, macro, company, person, internal
    success_condition: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    base_rate: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Status tracking
    status: Mapped[str] = mapped_column(
        String(20), default="active", nullable=False
    )  # active, resolved_correct, resolved_incorrect, expired, archived

    # Scenarios & probabilities
    bull_case: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    base_case: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    bear_case: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    prob_bull: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    prob_base: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    prob_bear: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Drivers & signals
    key_drivers: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    leading_signals: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    confirmation_triggers: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    invalidation_triggers: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)

    # Anti-thesis
    hidden_assumption: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    strongest_counterargument: Mapped[Optional[str]] = mapped_column(
        Text, nullable=True
    )

    # Decision link
    decision_implication: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    urgency: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)

    # Review
    next_review_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, nullable=True
    )
    review_cadence: Mapped[Optional[str]] = mapped_column(
        String(20), nullable=True
    )  # weekly, monthly, quarterly

    # Resolution
    actual_outcome: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Relations
    project_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("projects.id"), nullable=True
    )
    agent_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("agents.id"), nullable=True
    )

    # Flexible metadata (linked signal IDs, confidence history, etc.)
    metadata_: Mapped[Optional[dict]] = mapped_column("metadata", JSON, nullable=True)
