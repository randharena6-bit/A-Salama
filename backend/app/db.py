"""Connexion à PostgreSQL. Le schéma est créé par database/a-salama.sql, pas par l'ORM."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import parametres

_p = parametres()

moteur = create_async_engine(
    _p.database_url,
    pool_pre_ping=True,
    connect_args={"server_settings": {"search_path": "asalama,public", "timezone": "UTC"}},
    **({"poolclass": NullPool} if _p.pool_nul else {}),
)

FabriqueSession = async_sessionmaker(moteur, expire_on_commit=False)


async def session_db() -> AsyncIterator[AsyncSession]:
    async with FabriqueSession() as session:
        yield session
