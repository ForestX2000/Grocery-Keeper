from datetime import datetime, UTC
from sqlalchemy import (
    String,
    Text,
    Integer,
    ForeignKey,
    Numeric,
    DateTime,
    Index,
    CheckConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Batch(Base):
    __tablename__ = "batches"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    batch_number: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    quantity_received: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False)
    quantity_remaining: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False, default=0)
    unit_cost: Mapped[float] = mapped_column(Numeric(10, 4), nullable=False, default=0)
    produced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    supplier: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    is_archived: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)

    product: Mapped["Product"] = relationship(back_populates="batches")
    created_by_user: Mapped["User | None"] = relationship(back_populates="created_batches")
    movements: Mapped[list["StockMovement"]] = relationship(back_populates="batch")

    __table_args__ = (
        CheckConstraint("quantity_remaining >= 0", name="ck_batches_quantity_remaining_nonneg"),
        CheckConstraint("quantity_received > 0", name="ck_batches_quantity_received_pos"),
        CheckConstraint("expires_at > produced_at", name="ck_batches_expires_after_produced"),
        Index("ix_batches_product_expires", "product_id", "expires_at"),
        Index("ix_batches_fefo", "product_id", "expires_at", "id"),
        Index("ix_batches_active_product", "is_archived", "product_id"),
    )

    def __repr__(self) -> str:
        return f"<Batch(id={self.id}, product_id={self.product_id}, expires={self.expires_at.date()}, qty={self.quantity_remaining})>"