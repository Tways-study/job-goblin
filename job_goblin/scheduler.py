"""Optional daily scrape. `job-goblin schedule` (blocking) or use a cron entry running `job-goblin scrape`."""
from __future__ import annotations

import logging

log = logging.getLogger(__name__)


def run_daily(hour: int = 8, minute: int = 0) -> None:
    from apscheduler.schedulers.blocking import BlockingScheduler
    from .pipeline import run_scrape

    def job():
        for r in run_scrape().sources:
            log.info("%s: fetched=%d new=%d err=%s", r.name, r.fetched, r.new, r.error)

    sched = BlockingScheduler()
    sched.add_job(job, "cron", hour=hour, minute=minute)
    log.info("Scheduler started: daily scrape at %02d:%02d (Ctrl+C to stop)", hour, minute)
    sched.start()
