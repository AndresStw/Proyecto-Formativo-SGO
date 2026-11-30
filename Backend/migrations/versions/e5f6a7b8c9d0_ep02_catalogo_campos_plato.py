"""ep02 campos de catalogo en plato

Revision ID: e5f6a7b8c9d0
Revises: b3f1c8a2d904
Create Date: 2026-11-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, Sequence[str], None] = 'b3f1c8a2d904'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Agregar los campos del menú digital al plato."""
    op.add_column('plato', sa.Column('imagen', sa.String(length=255), nullable=True))
    op.add_column('plato', sa.Column('calorias', sa.Integer(), nullable=True))
    op.add_column('plato', sa.Column('rating', sa.DECIMAL(precision=2, scale=1), nullable=True))
    op.add_column('plato', sa.Column('tiempo', sa.String(length=20), nullable=True))


def downgrade() -> None:
    """Quitar los campos del menú digital del plato."""
    op.drop_column('plato', 'tiempo')
    op.drop_column('plato', 'rating')
    op.drop_column('plato', 'calorias')
    op.drop_column('plato', 'imagen')
