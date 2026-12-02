"""initial schema: users, properties, predictions, forecast_history, activity_logs

Revision ID: 0001
Revises:
Create Date: 2026-12-01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = ["users", "properties", "predictions", "forecast_history", "activity_logs"]


def _ts(name: str, with_onupdate: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("full_name", sa.String(length=200), nullable=True),
        sa.Column("hashed_password", sa.String(length=255), nullable=True),
        _ts("created_at"),
        _ts("updated_at"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("email", name=op.f("uq_users_email")),
    )

    op.create_table(
        "properties",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("property_title", sa.String(length=200), nullable=False),
        sa.Column("location", sa.String(length=200), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=False),
        sa.Column("bhk", sa.Integer(), nullable=False),
        sa.Column("total_area", sa.Float(), nullable=False),
        sa.Column("bathrooms", sa.Integer(), nullable=False),
        sa.Column("balcony", sa.Boolean(), nullable=True),
        sa.Column("price_per_sqft", sa.Float(), nullable=True),
        _ts("created_at"),
        _ts("updated_at"),
        sa.CheckConstraint("bhk BETWEEN 1 AND 20", name=op.f("ck_properties_bhk_range")),
        sa.CheckConstraint("total_area > 0", name=op.f("ck_properties_total_area_positive")),
        sa.CheckConstraint("bathrooms BETWEEN 0 AND 20", name=op.f("ck_properties_bathrooms_range")),
        sa.CheckConstraint(
            "price_per_sqft IS NULL OR price_per_sqft > 0", name=op.f("ck_properties_price_per_sqft_positive")
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_properties_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_properties")),
    )
    op.create_index("ix_properties_user_id", "properties", ["user_id"])
    op.create_index("ix_properties_city", "properties", ["city"])
    op.create_index("ix_properties_created_at", "properties", ["created_at"])

    op.create_table(
        "predictions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("property_id", sa.Integer(), nullable=True),
        sa.Column("location", sa.String(length=200), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=False),
        sa.Column("bhk", sa.Integer(), nullable=False),
        sa.Column("total_area", sa.Float(), nullable=False),
        sa.Column("bathrooms", sa.Integer(), nullable=False),
        sa.Column("balcony", sa.Boolean(), nullable=True),
        sa.Column("price_per_sqft", sa.Float(), nullable=True),
        sa.Column("predicted_price", sa.Float(), nullable=False),
        sa.Column("predicted_price_crores", sa.Float(), nullable=False),
        sa.Column("model_version", sa.String(length=64), nullable=True),
        _ts("created_at"),
        sa.CheckConstraint("bhk BETWEEN 1 AND 20", name=op.f("ck_predictions_bhk_range")),
        sa.CheckConstraint("total_area > 0", name=op.f("ck_predictions_total_area_positive")),
        sa.CheckConstraint("bathrooms BETWEEN 0 AND 20", name=op.f("ck_predictions_bathrooms_range")),
        sa.CheckConstraint(
            "price_per_sqft IS NULL OR price_per_sqft > 0", name=op.f("ck_predictions_price_per_sqft_positive")
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_predictions_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["property_id"], ["properties.id"], name=op.f("fk_predictions_property_id_properties"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_predictions")),
    )
    op.create_index("ix_predictions_user_id", "predictions", ["user_id"])
    op.create_index("ix_predictions_property_id", "predictions", ["property_id"])
    op.create_index("ix_predictions_city", "predictions", ["city"])
    op.create_index("ix_predictions_created_at", "predictions", ["created_at"])

    op.create_table(
        "forecast_history",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("region", sa.String(length=200), nullable=False),
        sa.Column("horizon", sa.Integer(), nullable=False),
        sa.Column("last_training_date", sa.DateTime(timezone=False), nullable=True),
        _ts("created_at"),
        sa.CheckConstraint("horizon > 0", name=op.f("ck_forecast_history_horizon_positive")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_forecast_history_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_forecast_history")),
    )
    op.create_index("ix_forecast_history_user_id", "forecast_history", ["user_id"])
    op.create_index("ix_forecast_history_region", "forecast_history", ["region"])
    op.create_index("ix_forecast_history_created_at", "forecast_history", ["created_at"])

    op.create_table(
        "activity_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("activity_type", sa.String(length=50), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_activity_logs_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_activity_logs")),
    )
    op.create_index("ix_activity_logs_user_id", "activity_logs", ["user_id"])
    op.create_index("ix_activity_logs_created_at", "activity_logs", ["created_at"])

    # ---- Supabase hardening ----------------------------------------------------
    # Supabase exposes the `public` schema through its Data API (PostgREST). Tables
    # created by migrations do NOT have Row Level Security enabled by default, so
    # anyone holding the public anon key could read/write them. This backend connects
    # directly as the table owner (which bypasses RLS), so we enable RLS with no
    # policies and revoke the API roles' privileges: the Data API gets no access.
    # On plain Postgres (no anon/authenticated roles) only the RLS part applies.
    for table in TABLES:
        op.execute(f'ALTER TABLE public."{table}" ENABLE ROW LEVEL SECURITY')
    op.execute(
        """
        DO $$
        DECLARE r text; t text;
        BEGIN
            FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                    FOREACH t IN ARRAY ARRAY['users','properties','predictions','forecast_history','activity_logs'] LOOP
                        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', t, r);
                    END LOOP;
                END IF;
            END LOOP;
        END
        $$;
        """
    )


def downgrade() -> None:
    op.drop_table("activity_logs")
    op.drop_table("forecast_history")
    op.drop_table("predictions")
    op.drop_table("properties")
    op.drop_table("users")
