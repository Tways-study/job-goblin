"""Indeed (Philippines) + Glassdoor via python-jobspy. No LinkedIn."""
from __future__ import annotations

import logging
import math
import time

from ..models import JobIn
from .base import Source, apply_limit, parse_dt, search_terms

log = logging.getLogger(__name__)
PERIODS = {"yearly", "monthly", "weekly", "daily", "hourly"}


def _f(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    return v


def parse_jobspy_rows(rows: list[dict]) -> list[JobIn]:
    out = []
    for r in rows:
        title, company = _f(r.get("title")), _f(r.get("company"))
        url = _f(r.get("job_url"))
        if not (title and company and url):
            continue
        loc = _f(r.get("location")) or ""
        dp = _f(r.get("date_posted"))
        posted = parse_dt(dp.isoformat()) if hasattr(dp, "isoformat") else parse_dt(dp)
        period = str(_f(r.get("interval")) or "").lower()
        out.append(JobIn(
            source=str(_f(r.get("site")) or "jobspy"), external_id=str(_f(r.get("id")) or ""),
            title=str(title), company=str(company), location=str(loc),
            remote=bool(_f(r.get("is_remote"))) or "remote" in str(loc).lower(), url=str(url),
            description=str(_f(r.get("description")) or ""),
            salary_min=_f(r.get("min_amount")), salary_max=_f(r.get("max_amount")),
            currency=str(_f(r.get("currency")) or ""),
            salary_period=period if period in PERIODS else "", posted_at=posted, region="ph"))
    return out


class JobSpySource(Source):
    name = "jobspy"

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        from jobspy import scrape_jobs  # imported lazily: heavy + optional
        c = self.cfg.get("jobspy") or {}
        sites = [s for s in c.get("sites", ["indeed", "glassdoor"]) if s != "linkedin"]
        per = min(limit or c.get("results_per_term", 15), c.get("results_per_term", 15))
        jobs: list[JobIn] = []
        errors: list[str] = []
        for term in search_terms(self.cfg)[:6]:
            for site in sites:  # per-site call so one blocked site doesn't hide the other
                try:
                    df = scrape_jobs(site_name=[site], search_term=term,
                                     location=c.get("location", "Philippines"),
                                     results_wanted=per, hours_old=c.get("hours_old", 336),
                                     country_indeed=c.get("country_indeed", "philippines"),
                                     description_format="markdown", verbose=0)
                    jobs.extend(parse_jobspy_rows(df.to_dict("records")))
                except Exception as e:
                    log.warning("jobspy/%s ('%s') failed: %s", site, term, e)
                    errors.append(f"{site}: {e}")
                time.sleep(self.http_cfg["delay_seconds"])
        if not jobs and errors:
            raise RuntimeError("; ".join(sorted(set(errors)))[:300])
        return apply_limit(jobs, limit, self.cfg)
