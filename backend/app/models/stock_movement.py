import enum
from datetime import datetime, UTC
from sqlalchemy import (
    String,
    Text,
    Integer,
    ForeignKey,
    Numeric,
    DateTime,
    Enum,
    Index,
    CheckConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class MovementType(str, enum.Enum):
    IN = "in"              # Приёмка
    OUT = "out"            # Списание на приготовление
    WASTE = "waste"        # Списание брака/истечка
    INVENTORY = "inventory"  # Инвентаризация (корректировка)
    RETURN = "return"      # Возврат от поставщика


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    batch_id: Mapped[int] = mapped_column(
        ForeignKey("batches.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    movement_type: Mapped[MovementType] = mapped_column(
        Enum(MovementType, native_enum=False), nullable=False, index=True
    )
    quantity: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False)
    quantity_before: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False)
    quantity_after: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    reference_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    reference_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False, index=True
    )

    batch: Mapped["Batch"] = relationship(back_populates="movements")
    user: Mapped["User | None"] = relationship(back_populates="stock_movements")

    __table_args__ = (
        CheckConstraint("quantity != 0", name="ck_movements_quantity_nonzero"),
        Index("ix_movements_batch_created", "batch_id", "created_at"),
        Index("ix_movements_type_created", "movement_type", "created_at"),
        Index("ix_movements_reference", "reference_type", "reference_id"),
    )

    def __repr__(self) -> str:
        return f"<StockMovement(id={self.id}, batch={self.batch_id}, type={self.movement_type.value}, qty={self.quantity})>"