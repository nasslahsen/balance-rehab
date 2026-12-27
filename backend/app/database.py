import logging
import os
from datetime import datetime
from pathlib import Path

from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
DATA_DIR.mkdir(exist_ok=True)

DATABASE_URL = os.getenv("BALANCEREHAB_DATABASE_URL", f"sqlite:///{DATA_DIR / 'balancerehab.db'}")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create tables; a local SQLite file from an older schema is set aside and rebuilt."""
    from app import models  # noqa: F401  (registers the tables on Base.metadata)

    global engine
    if _schema_is_outdated():
        engine = _archive_sqlite_file()
        SessionLocal.configure(bind=engine)
    Base.metadata.create_all(bind=engine)


def _schema_is_outdated() -> bool:
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    for table in Base.metadata.sorted_tables:
        if table.name not in existing_tables:
            continue
        existing_columns = {column["name"] for column in inspector.get_columns(table.name)}
        if not {column.name for column in table.columns} <= existing_columns:
            return True
    return False


def _archive_sqlite_file():
    database = make_url(DATABASE_URL).database
    if not database or database == ":memory:":
        raise RuntimeError("Database schema is outdated and cannot be archived automatically.")
    engine.dispose()
    path = Path(database)
    archived = path.with_name(f"{path.stem}.{datetime.now():%Y%m%d-%H%M%S}.bak")
    path.rename(archived)
    logger.warning("Database schema changed; previous database moved to %s", archived)
    return create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
