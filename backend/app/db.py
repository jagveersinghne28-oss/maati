from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.engine import Connection

from .config import get_settings

engine = create_engine(
    get_settings().database_url,
    pool_size=5,
    max_overflow=5,
    pool_pre_ping=True,
    pool_recycle=1800,
    future=True,
)


def get_conn() -> Iterator[Connection]:
    """One transaction per request: commits on success, rolls back on error."""
    with engine.begin() as conn:
        yield conn
