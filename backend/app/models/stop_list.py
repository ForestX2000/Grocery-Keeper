from datetime import datetime, UTC
from sqlalchemy import String, Text, Integer, ForeignKey, DateTime, Boolean, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class StopListEntry(Base):
    __tablename__ = "stop_list"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    dish_id: Mapped[int] = mapped_column(
        ForeignKey("dishes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    missing_product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    auto_generated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False, index=True
    )

    dish: Mapped["Dish"] = relationship(back_populates="stop_list_entries")
    missing_product: Mapped["Product | None"] = relationship()

    __table_args__ = (
        UniqueConstraint("dish_id", "auto_generated", name="uq_stop_list_dish_auto"),
        Index("ix_stop_list_active", "resolved_at"),
    )

    def __repr__(self) -> str:
        status = "resolved" if self.resolved_at else "active"
        return f"<StopListEntry(id={self.id}, dish_id={self.dish_id}, {status})>"