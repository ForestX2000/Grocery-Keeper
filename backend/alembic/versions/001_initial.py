"""Initial migration

Revision ID: 001
Revises: 
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Users table
    op.create_table(
        'users',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('hashed_password', sa.String(length=255), nullable=False),
        sa.Column('full_name', sa.String(length=255), nullable=False),
        sa.Column('role', sa.Enum('admin', 'manager', 'storekeeper', 'cook', name='roleenum', native_enum=False), nullable=False, server_default='storekeeper'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('is_superuser', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('last_login', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
    )
    op.create_index('ix_users_email_active', 'users', ['email', 'is_active'])

    # Categories table
    op.create_table(
        'categories',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )

    # Products table
    op.create_table(
        'products',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('sku', sa.String(length=50), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category_id', sa.Integer(), nullable=True),
        sa.Column('unit', sa.String(length=20), nullable=False, server_default='kg'),
        sa.Column('min_stock_level', sa.Numeric(10, 3), nullable=False, server_default='0'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('sku'),
    )
    op.create_index('ix_products_category_active', 'products', ['category_id', 'is_active'])
    op.create_index('ix_products_name_search', 'products', ['name'])

    # Batches table
    op.create_table(
        'batches',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('product_id', sa.Integer(), nullable=False),
        sa.Column('batch_number', sa.String(length=100), nullable=False),
        sa.Column('quantity_received', sa.Numeric(10, 3), nullable=False),
        sa.Column('quantity_remaining', sa.Numeric(10, 3), nullable=False, server_default='0'),
        sa.Column('unit_cost', sa.Numeric(10, 4), nullable=False, server_default='0'),
        sa.Column('produced_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('received_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('supplier', sa.String(length=255), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.Column('is_archived', sa.Boolean(), nullable=False, server_default='false'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['product_id'], ['products.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.CheckConstraint('quantity_remaining >= 0', name='ck_batches_quantity_remaining_nonneg'),
        sa.CheckConstraint('quantity_received > 0', name='ck_batches_quantity_received_pos'),
        sa.CheckConstraint('expires_at > produced_at', name='ck_batches_expires_after_produced'),
    )
    op.create_index('ix_batches_product_expires', 'batches', ['product_id', 'expires_at'])
    op.create_index('ix_batches_fefo', 'batches', ['product_id', 'expires_at', 'id'])
    op.create_index('ix_batches_active_product', 'batches', ['is_archived', 'product_id'])
    op.create_index('ix_batches_batch_number', 'batches', ['batch_number'])

    # Dishes table
    op.create_table(
        'dishes',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('code', sa.String(length=50), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('sale_price', sa.Numeric(10, 2), nullable=False, server_default='0'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('popularity_score', sa.Numeric(5, 2), nullable=False, server_default='0'),
        sa.Column('prep_time_minutes', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('code'),
    )
    op.create_index('ix_dishes_category_active', 'dishes', ['category', 'is_active'])

    # Recipe Items table
    op.create_table(
        'recipe_items',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('dish_id', sa.Integer(), nullable=False),
        sa.Column('product_id', sa.Integer(), nullable=False),
        sa.Column('quantity_per_portion', sa.Numeric(10, 3), nullable=False),
        sa.Column('unit', sa.String(length=20), nullable=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.ForeignKeyConstraint(['dish_id'], ['dishes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['product_id'], ['products.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('dish_id', 'product_id', name='uq_recipe_dish_product'),
    )
    op.create_index('ix_recipe_items_dish_order', 'recipe_items', ['dish_id', 'sort_order'])

    # Stock Movements table
    op.create_table(
        'stock_movements',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('batch_id', sa.Integer(), nullable=False),
        sa.Column('movement_type', sa.Enum('in', 'out', 'waste', 'inventory', 'return', name='movementtype', native_enum=False), nullable=False),
        sa.Column('quantity', sa.Numeric(10, 3), nullable=False),
        sa.Column('quantity_before', sa.Numeric(10, 3), nullable=False),
        sa.Column('quantity_after', sa.Numeric(10, 3), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('reference_id', sa.Integer(), nullable=True),
        sa.Column('reference_type', sa.String(length=50), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['batch_id'], ['batches.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.CheckConstraint('quantity != 0', name='ck_movements_quantity_nonzero'),
    )
    op.create_index('ix_movements_batch_created', 'stock_movements', ['batch_id', 'created_at'])
    op.create_index('ix_movements_type_created', 'stock_movements', ['movement_type', 'created_at'])
    op.create_index('ix_movements_reference', 'stock_movements', ['reference_type', 'reference_id'])
    op.create_index('ix_movements_user_created', 'stock_movements', ['user_id', 'created_at'])

    # Stop List table
    op.create_table(
        'stop_list',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('dish_id', sa.Integer(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('missing_product_id', sa.Integer(), nullable=True),
        sa.Column('auto_generated', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('resolved_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.ForeignKeyConstraint(['dish_id'], ['dishes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['missing_product_id'], ['products.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['resolved_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('dish_id', 'auto_generated', name='uq_stop_list_dish_auto'),
    )
    op.create_index('ix_stop_list_active', 'stop_list', ['resolved_at'])


def downgrade() -> None:
    op.drop_table('stop_list')
    op.drop_table('stock_movements')
    op.drop_table('recipe_items')
    op.drop_table('dishes')
    op.drop_table('batches')
    op.drop_table('products')
    op.drop_table('categories')
    op.drop_table('users')