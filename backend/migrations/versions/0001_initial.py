"""Initial schema with session versioning and shared rate limiting.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-05 08:30:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _columns(inspector: sa.Inspector, table: str) -> set[str]:
    return {column["name"] for column in inspector.get_columns(table)}


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "users" not in tables:
        op.create_table(
            "users",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("google_sub", sa.String(length=128), nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("display_name", sa.String(length=255), nullable=False, server_default=""),
            sa.Column("occupation", sa.String(length=120), nullable=False, server_default=""),
            sa.Column("avatar_url", sa.String(length=512), nullable=True),
            sa.Column("account_status", sa.String(length=32), nullable=False, server_default="active"),
            sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_users_google_sub", "users", ["google_sub"], unique=True)
        op.create_index("ix_users_email", "users", ["email"], unique=True)
    else:
        user_columns = _columns(inspector, "users")
        with op.batch_alter_table("users") as batch:
            if "occupation" not in user_columns:
                batch.add_column(
                    sa.Column("occupation", sa.String(length=120), nullable=False, server_default="")
                )
            if "token_version" not in user_columns:
                batch.add_column(
                    sa.Column("token_version", sa.Integer(), nullable=False, server_default="0")
                )

    if "mosques" not in tables:
        op.create_table(
            "mosques",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("created_by_user_id", sa.String(length=36), nullable=True),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("mosque_type", sa.String(length=32), nullable=False, server_default="masjid"),
            sa.Column("latitude", sa.Float(), nullable=False),
            sa.Column("longitude", sa.Float(), nullable=False),
            sa.Column("geofence_radius_m", sa.Integer(), nullable=False, server_default="150"),
            sa.Column("location_source", sa.String(length=32), nullable=False, server_default="place_search"),
            sa.Column("location_version", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"]),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_mosques_created_by_user_id", "mosques", ["created_by_user_id"])

    if "capture_sessions" not in tables:
        op.create_table(
            "capture_sessions",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("user_id", sa.String(length=36), nullable=False),
            sa.Column("mosque_id", sa.String(length=36), nullable=False),
            sa.Column("nonce_hash", sa.String(length=64), nullable=False),
            sa.Column("issued_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="issued"),
            sa.ForeignKeyConstraint(["mosque_id"], ["mosques.id"]),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_capture_sessions_user_id", "capture_sessions", ["user_id"])
        op.create_index("ix_capture_sessions_mosque_id", "capture_sessions", ["mosque_id"])
        op.create_index("ix_capture_sessions_nonce_hash", "capture_sessions", ["nonce_hash"])

    if "attendance_records" not in tables:
        op.create_table(
            "attendance_records",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("user_id", sa.String(length=36), nullable=False),
            sa.Column("mosque_id", sa.String(length=36), nullable=False),
            sa.Column("capture_session_id", sa.String(length=36), nullable=False, unique=True),
            sa.Column("object_key", sa.String(length=512), nullable=False),
            sa.Column("server_sha256", sa.String(length=64), nullable=False),
            sa.Column("perceptual_hash", sa.String(length=16), nullable=True),
            sa.Column("client_sha256", sa.String(length=64), nullable=True),
            sa.Column("client_captured_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("server_received_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("latitude", sa.Float(), nullable=True),
            sa.Column("longitude", sa.Float(), nullable=True),
            sa.Column("location_accuracy_m", sa.Float(), nullable=True),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="pending_review"),
            sa.Column("reason_summary", sa.String(length=255), nullable=False, server_default=""),
            sa.Column("verification_version", sa.String(length=32), nullable=False, server_default="v1.0"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["capture_session_id"], ["capture_sessions.id"]),
            sa.ForeignKeyConstraint(["mosque_id"], ["mosques.id"]),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_attendance_records_user_id", "attendance_records", ["user_id"])
        op.create_index("ix_attendance_records_mosque_id", "attendance_records", ["mosque_id"])
        op.create_index("ix_attendance_records_server_sha256", "attendance_records", ["server_sha256"])
        op.create_index("ix_attendance_records_perceptual_hash", "attendance_records", ["perceptual_hash"])
        op.create_index("ix_attendance_records_created_at", "attendance_records", ["created_at"])
    else:
        attendance_columns = _columns(inspector, "attendance_records")
        if "perceptual_hash" not in attendance_columns:
            with op.batch_alter_table("attendance_records") as batch:
                batch.add_column(sa.Column("perceptual_hash", sa.String(length=16), nullable=True))

    if "verification_checks" not in tables:
        op.create_table(
            "verification_checks",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("attendance_record_id", sa.String(length=36), nullable=False),
            sa.Column("check_name", sa.String(length=64), nullable=False),
            sa.Column("result", sa.String(length=32), nullable=False),
            sa.Column("reason_code", sa.String(length=64), nullable=True),
            sa.Column("details_json", sa.Text(), nullable=False, server_default="{}"),
            sa.Column("checked_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["attendance_record_id"], ["attendance_records.id"]),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            "ix_verification_checks_attendance_record_id",
            "verification_checks",
            ["attendance_record_id"],
        )

    if "audit_events" not in tables:
        op.create_table(
            "audit_events",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("actor_user_id", sa.String(length=36), nullable=True),
            sa.Column("entity_type", sa.String(length=64), nullable=False),
            sa.Column("entity_id", sa.String(length=64), nullable=False),
            sa.Column("event_type", sa.String(length=64), nullable=False),
            sa.Column("event_metadata", sa.Text(), nullable=False, server_default="{}"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_audit_events_actor_user_id", "audit_events", ["actor_user_id"])

    if "rate_limit_hits" not in tables:
        op.create_table(
            "rate_limit_hits",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("bucket_key", sa.String(length=255), nullable=False),
            sa.Column("created_at", sa.Float(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_rate_limit_hits_bucket_key", "rate_limit_hits", ["bucket_key"])
        op.create_index("ix_rate_limit_hits_created_at", "rate_limit_hits", ["created_at"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "rate_limit_hits" in tables:
        op.drop_index("ix_rate_limit_hits_created_at", table_name="rate_limit_hits")
        op.drop_index("ix_rate_limit_hits_bucket_key", table_name="rate_limit_hits")
        op.drop_table("rate_limit_hits")
    if "audit_events" in tables:
        op.drop_table("audit_events")
    if "verification_checks" in tables:
        op.drop_table("verification_checks")
    if "attendance_records" in tables:
        op.drop_table("attendance_records")
    if "capture_sessions" in tables:
        op.drop_table("capture_sessions")
    if "mosques" in tables:
        op.drop_table("mosques")
    if "users" in tables:
        op.drop_table("users")
