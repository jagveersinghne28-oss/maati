"""Apply SQL migrations in backend/migrations (idempotent). Run: python scripts/migrate.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sqlalchemy import text  # noqa: E402

from app.db import engine  # noqa: E402

for f in sorted((Path(__file__).resolve().parents[1] / "migrations").glob("*.sql")):
    with engine.begin() as c:
        c.exec_driver_sql(f.read_text(encoding="utf-8").replace("%", "%%"))
    print("applied", f.name)
with engine.connect() as c:
    print([r[0] for r in c.execute(text("select tablename from pg_tables where schemaname='public' order by 1"))])
