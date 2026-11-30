"""pedido mesero y usuario nullable

Revision ID: b3f1c8a2d904
Revises: 22d405242756
Create Date: 2026-11-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b3f1c8a2d904'
down_revision: Union[str, Sequence[str], None] = '22d405242756'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Permitir pedidos locales sin cliente y domicilios sin mesero."""
    op.alter_column(
        'pedido',
        'Mesero_id_mesero',
        existing_type=sa.Integer(),
        nullable=True,
    )
    op.alter_column(
        'pedido',
        'users_id_users',
        existing_type=sa.Integer(),
        nullable=True,
    )


def downgrade() -> None:
    """Volver a exigir mesero y usuario en el pedido."""
    op.alter_column(
        'pedido',
        'Mesero_id_mesero',
        existing_type=sa.Integer(),
        nullable=False,
    )
    op.alter_column(
        'pedido',
        'users_id_users',
        existing_type=sa.Integer(),
        nullable=False,
    )
