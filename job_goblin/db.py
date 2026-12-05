from __future__ import annotations

from contextlib import contextmanager
from typing import Iterable

from sqlalchemy import event
from sqlmodel import Session, SQLModel, create_engine, select

from . import config
from .models import Job, JobIn

_engine = None


def get_engine(path=None):
    global _engine
    if path is not None:
        eng = create_engine(f"sqlite:///{path}")
        SQLModel.metadata.create_all(eng)
        return eng
    if _engine is None:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{config.DB_PATH}")
        SQLModel.metadata.create_all(_engine)
    return _engine


@contextmanager
def session(engine=None):
    with Session(engine or get_engine()) as s:
        yield s


def upsert_jobs(s: Session, jobs: Iterable[JobIn]) -> tuple[int, int]:
    """Insert new jobs, deduping by hash(company+title+location). Returns (new, dupes)."""
    existing = set(s.exec(select(Job.hash)).all())
    new = dupes = 0
    for j in jobs:
        h = j.hash
        if h in existing or not j.title or not j.company:
            dupes += 1
            continue
        existing.add(h)
        data = j.model_dump()
        s.add(Job(hash=h, is_internship=j.is_internship, **data))
        new += 1
    s.commit()
    return new, dupes
