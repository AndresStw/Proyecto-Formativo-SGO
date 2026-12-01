"""Configura el menú diario, los métodos de pago y el cierre de caja."""

import sqlalchemy as sa
from alembic import op

revision = "c6d2a41ab938"
down_revision = "5ab8d1a04c72"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "metodospago", sa.Column("activo", sa.Boolean(), nullable=False, server_default=sa.true())
    )
    op.create_table(
        "menu_diario",
        sa.Column("fecha", sa.Date(), primary_key=True),
        sa.Column("productos", sa.JSON(), nullable=False),
    )

    op.create_table(
        "caja_dia",
        sa.Column("fecha", sa.Date(), primary_key=True),
        sa.Column("cerrada_en", sa.DateTime(), nullable=True),
        sa.Column("cerrada_por", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
    )


def downgrade():
    op.drop_table("caja_dia")
    op.drop_table("menu_diario")
    op.drop_column("metodospago", "activo")
