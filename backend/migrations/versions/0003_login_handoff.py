"""Add one-time PWA login handoff codes.

Revision ID: 0003_login_handoff
Revises: 0002_mosque_registry
Create Date: 2026-12-06 07:45:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_login_handoff"
down_revision: Union[str, None] = "0002_mosque_registry"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "login_handoffs" in set(inspector.get_table_names()):
        return

    op.create_table(
        "login_handoffs",
        sa.Column("code_hash", sa.String(length=64), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("code_hash"),
    )
    op.create_index("ix_login_handoffs_user_id", "login_handoffs", ["user_id"])


def downgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "login_handoffs" not in set(inspector.get_table_names()):
        return
    op.drop_index("ix_login_handoffs_user_id", table_name="login_handoffs")
    op.drop_table("login_handoffs")
