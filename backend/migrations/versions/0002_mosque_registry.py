"""Add mosque registry verification fields.

Revision ID: 0002_mosque_registry
Revises: 0001_initial
Create Date: 2026-12-05 14:10:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_mosque_registry"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "mosques" not in set(inspector.get_table_names()):
        return
    columns = {column["name"] for column in inspector.get_columns("mosques")}
    with op.batch_alter_table("mosques") as batch:
        if "registry_status" not in columns:
            batch.add_column(sa.Column("registry_status", sa.String(length=32), nullable=True))
        if "registry_checked_at" not in columns:
            batch.add_column(sa.Column("registry_checked_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "mosques" not in set(inspector.get_table_names()):
        return
    columns = {column["name"] for column in inspector.get_columns("mosques")}
    with op.batch_alter_table("mosques") as batch:
        if "registry_checked_at" in columns:
            batch.drop_column("registry_checked_at")
        if "registry_status" in columns:
            batch.drop_column("registry_status")
