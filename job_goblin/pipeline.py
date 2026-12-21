"""Run all sources (each isolated) -> normalize -> dedupe -> store."""
from __future__ import annotations

import logging
from dataclasses import dataclass, field

from . import config, db
from .sources.ats import AtsSource
from .sources.jobspy_src import JobSpySource
from .sources.jobstreet import JobStreetSource
from .sources.kalibrr import KalibrrSource
from .sources.remoteok import RemoteOKSource

log = logging.getLogger(__name__)

REGISTRY = {"ats": AtsSource, "remoteok": RemoteOKSource, 
            "jobspy": JobSpySource, "kalibrr": KalibrrSource, "jobstreet": JobStreetSource}


@dataclass
class SourceResult:
    name: str
    fetched: int = 0
    new: int = 0
    error: str = ""


@dataclass
class RunResult:
    sources: list[SourceResult] = field(default_factory=list)


def run_scrape(limit: int | None = None, only: list[str] | None = None,
               cfg: dict | None = None, engine=None, registry: dict | None = None) -> RunResult:
    cfg = cfg if cfg is not None else config.load_config()
    enabled = cfg.get("sources") or {}
    registry = registry or REGISTRY
    res = RunResult()
    for name, cls in registry.items():
        if only and name not in only:
            continue
        if not only and not enabled.get(name, True):
            continue
        sr = SourceResult(name)
        try:
            jobs = cls(cfg).fetch(limit)
            sr.fetched = len(jobs)
            with db.session(engine) as s:
                sr.new, _ = db.upsert_jobs(s, jobs, cfg)
        except Exception as e:  # every source fails on its own
            sr.error = f"{type(e).__name__}: {e}"
            log.warning("source %s failed: %s", name, sr.error)
        res.sources.append(sr)
    try:  # old rows and changed rules: judge everything stored, DB-wide repost counts included
        with db.session(engine) as s:
            db.recheck_jobs(s, cfg)
    except Exception as e:
        log.warning("legitimacy recheck failed: %s", e)
    return res
