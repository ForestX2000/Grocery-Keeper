from sqlalchemy import String, Text, Integer, ForeignKey, Numeric, Boolean, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime, UTC

from app.models.base import Base


class Dish(Base):
    __tablename__ = "dishes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    sale_price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    popularity_score: Mapped[float] = mapped_column(Numeric(5, 2), default=0, nullable=False)
    prep_time_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[int] = mapped_column(
        Integer, nullable=False, default=lambda: int(datetime.now(UTC).timestamp())
    )
    updated_at: Mapped[int] = mapped_column(
        Integer, nullable=False, default=lambda: int(datetime.now(UTC).timestamp()), onupdate=lambda: int(datetime.now(UTC).timestamp())
    )

    recipe_items: Mapped[list["RecipeItem"]] = relationship(
        back_populates="dish", cascade="all, delete-orphan"
    )
    stop_list_entries: Mapped[list["StopListEntry"]] = relationship(back_populates="dish")

    __table_args__ = (
        Index("ix_dishes_category_active", "category", "is_active"),
    )

    def __repr__(self) -> str:
        return f"<Dish(id={self.id}, code={self.code}, name={self.name})>"


class RecipeItem(Base):
    __tablename__ = "recipe_items"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    dish_id: Mapped[int] = mapped_column(
        ForeignKey("dishes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    quantity_per_portion: Mapped[float] = mapped_column(Numeric(10, 3), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    dish: Mapped["Dish"] = relationship(back_populates="recipe_items")
    product: Mapped["Product"] = relationship(back_populates="recipe_items")

    __table_args__ = (
        UniqueConstraint("dish_id", "product_id", name="uq_recipe_dish_product"),
        Index("ix_recipe_items_dish_order", "dish_id", "sort_order"),
    )

    def __repr__(self) -> str:
        return f"<RecipeItem(dish_id={self.dish_id}, product_id={self.product_id}, qty={self.quantity_per_portion})>"