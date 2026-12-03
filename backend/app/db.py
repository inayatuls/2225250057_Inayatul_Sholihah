from collections.abc import AsyncIterator
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


_settings = get_settings()
_engine_kw: dict[str, Any] = {"connect_args": _settings.db_connect_args}
if _settings.is_serverless:
    # Vercel Function: jangan simpan koneksi antarpermintaan (instance dapat dibekukan & event loop berganti).
    # Pengumpulan koneksi diserahkan ke pooler Neon (URL "-pooler").
    _engine_kw["poolclass"] = NullPool
else:
    # Neon dapat "tidur" & memutus koneksi lama: cek koneksi sebelum dipakai
    _engine_kw["pool_pre_ping"] = True

engine = create_async_engine(_settings.sqlalchemy_url, **_engine_kw)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
