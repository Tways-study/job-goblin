from __future__ import annotations

from contextlib import contextmanager
from typing import Iterable

from sqlalchemy import event
from sqlmodel import Session, SQLModel, create_engine, select

from . import config, legitimacy
from .models import Job, JobIn

_engine = None


def _migrate(eng) -> None:
    """There's no migration tool: add the columns an older jobs.db lacks, keeping every row."""
    with eng.begin() as c:
        have = {r[1] for r in c.exec_driver_sql("PRAGMA table_info(job)")}
        if "match_breakdown" not in have:
            c.exec_driver_sql("ALTER TABLE job ADD COLUMN match_breakdown VARCHAR")
        for col, default in (("trust_tier", "''"), ("red_flags", "'[]'"), ("flags_dismissed", "'[]'")):
            if col not in have:
                c.exec_driver_sql(f"ALTER TABLE job ADD COLUMN {col} VARCHAR NOT NULL DEFAULT {default}")
        if "salary_period" not in have:
            c.exec_driver_sql("ALTER TABLE job ADD COLUMN salary_period VARCHAR NOT NULL DEFAULT ''")
            # these two sources always quote the same period; others are filled by a later search
            c.exec_driver_sql("UPDATE job SET salary_period = CASE source WHEN 'remoteok' THEN 'yearly' "
                              "ELSE 'monthly' END WHERE source IN ('remoteok', 'kalibrr') "
                              "AND (salary_min > 0 OR salary_max > 0)")


def get_engine(path=None):
    global _engine
    if path is not None:
        eng = create_engine(f"sqlite:///{path}")
        SQLModel.metadata.create_all(eng)
        _migrate(eng)
        return eng
    if _engine is None:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{config.DB_PATH}")
        SQLModel.metadata.create_all(_engine)
        _migrate(_engine)
    return _engine


@contextmanager
def session(engine=None):
    with Session(engine or get_engine()) as s:
        yield s


def _fill_period(s: Session, job_hash: str, j: JobIn) -> None:
    row = s.exec(select(Job).where(Job.hash == job_hash)).first()
    if row and not row.salary_period and (row.salary_min, row.salary_max) == (j.salary_min, j.salary_max):
        row.salary_period = j.salary_period
        s.add(row)


def _set_verdict(row: Job, a: legitimacy.Assessment) -> None:
    row.trust_tier, row.red_flags = a.tier, legitimacy.flags_json(a)


def upsert_jobs(s: Session, jobs: Iterable[JobIn], cfg: dict | None = None) -> tuple[int, int]:
    """Insert new jobs, deduping by hash(company+title+location). Returns (new, dupes).
    Every job gets a trust verdict; a re-scrape refreshes it but never un-dismisses a flag."""
    cfg = cfg or {}
    jobs = list(jobs)
    counts = legitimacy.repost_counts(jobs)
    existing = set(s.exec(select(Job.hash)).all())
    new = dupes = 0
    for j in jobs:
        h = j.hash
        verdict = legitimacy.assess(j, cfg, counts.get(legitimacy.description_fingerprint(j.description), 0))
        if h in existing or not j.title or not j.company:
            if h in existing:
                row = s.exec(select(Job).where(Job.hash == h)).first()
                if row:
                    _set_verdict(row, verdict)
                    s.add(row)
                if j.salary_period:
                    _fill_period(s, h, j)
            dupes += 1
            continue
        existing.add(h)
        data = j.model_dump()
        row = Job(hash=h, is_internship=j.is_internship, **data)
        _set_verdict(row, verdict)
        s.add(row)
        new += 1
    s.commit()
    return new, dupes


def recheck_jobs(s: Session, cfg: dict | None = None) -> int:
    """Re-assess every stored job (rules change, old rows). Dismissals are left alone."""
    cfg = cfg or {}
    rows = list(s.exec(select(Job)).all())
    counts = legitimacy.repost_counts(rows)
    changed = 0
    for row in rows:
        before = (row.trust_tier, row.red_flags)
        _set_verdict(row, legitimacy.assess(row, cfg, counts.get(legitimacy.description_fingerprint(row.description), 0)))
        if (row.trust_tier, row.red_flags) != before:
            s.add(row)
            changed += 1
    s.commit()
    return changed
