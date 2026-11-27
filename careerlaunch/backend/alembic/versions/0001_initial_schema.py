"""Create users, internships, and registrations tables

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-11-27 09:30:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("college", sa.String(length=200), nullable=False),
        sa.Column("course", sa.String(length=150), nullable=False),
        sa.Column("graduation_year", sa.Integer(), nullable=False),
        sa.Column("skills", postgresql.ARRAY(sa.String(length=100)), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_id"), "users", ["id"], unique=False)

    op.create_table(
        "internships",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("company", sa.String(length=150), nullable=False),
        sa.Column("location", sa.String(length=150), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "required_skills",
            postgresql.ARRAY(sa.String(length=100)),
            nullable=False,
        ),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("internship_type", sa.String(length=50), nullable=False),
        sa.Column("duration", sa.String(length=100), nullable=False),
        sa.Column(
            "is_active",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_internships_category"), "internships", ["category"], unique=False)
    op.create_index(op.f("ix_internships_id"), "internships", ["id"], unique=False)
    op.create_index(
        op.f("ix_internships_internship_type"),
        "internships",
        ["internship_type"],
        unique=False,
    )
    op.create_index(op.f("ix_internships_is_active"), "internships", ["is_active"], unique=False)
    op.create_index(op.f("ix_internships_location"), "internships", ["location"], unique=False)

    op.create_table(
        "registrations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("internship_id", sa.Integer(), nullable=True),
        sa.Column("experiment_identity", sa.String(length=150), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["internship_id"], ["internships.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_registrations_id"), "registrations", ["id"], unique=False)
    op.create_index(
        op.f("ix_registrations_internship_id"),
        "registrations",
        ["internship_id"],
        unique=False,
    )
    op.create_index(op.f("ix_registrations_user_id"), "registrations", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_registrations_user_id"), table_name="registrations")
    op.drop_index(op.f("ix_registrations_internship_id"), table_name="registrations")
    op.drop_index(op.f("ix_registrations_id"), table_name="registrations")
    op.drop_table("registrations")

    op.drop_index(op.f("ix_internships_location"), table_name="internships")
    op.drop_index(op.f("ix_internships_is_active"), table_name="internships")
    op.drop_index(op.f("ix_internships_internship_type"), table_name="internships")
    op.drop_index(op.f("ix_internships_id"), table_name="internships")
    op.drop_index(op.f("ix_internships_category"), table_name="internships")
    op.drop_table("internships")

    op.drop_index(op.f("ix_users_id"), table_name="users")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")
