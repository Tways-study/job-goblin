"""Kalibrr public search endpoint (JSON)."""
from __future__ import annotations

import logging

from ..models import JobIn
from .base import Source, apply_limit, html_to_text, parse_dt, search_terms

log = logging.getLogger(__name__)
SEARCH = "https://www.kalibrr.com/kjs/job_board/search"
PERIODS = {"year": "yearly", "month": "monthly", "week": "weekly", "day": "daily", "hour": "hourly"}


def parse_kalibrr(payload: dict) -> list[JobIn]:
    out = []
    for j in payload.get("jobs", []):
        comp = j.get("company") or {}
        ac = (j.get("google_location") or {}).get("address_components") or {}
        loc = ", ".join(x for x in (ac.get("city"), ac.get("country")) if x)
        slug, code = j.get("slug", ""), comp.get("code", "")
        url = f"https://www.kalibrr.com/c/{code}/jobs/{j.get('id')}/{slug}" if code else ""
        desc = html_to_text(j.get("description", "")) + "\n" + html_to_text(j.get("qualifications", ""))
        out.append(JobIn(
            source="kalibrr", external_id=str(j.get("id", "")), title=j.get("name", ""),
            company=j.get("company_name") or comp.get("name", ""), location=loc,
            remote=bool(j.get("is_work_from_home")), url=url, description=desc.strip(),
            salary_min=j.get("base_salary"), salary_max=j.get("maximum_salary"),
            currency=j.get("salary_currency") or "",
            salary_period=PERIODS.get(j.get("salary_interval"), ""),
            posted_at=parse_dt(j.get("activation_date")),
            region="ph"))
    return out


class KalibrrSource(Source):
    name = "kalibrr"
    respect_robots = True

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        jobs: list[JobIn] = []
        per = min(limit or 15, 30)
        for term in search_terms(self.cfg)[:6]:
            r = self.get(SEARCH, params={"limit": per, "offset": 0, "country": "Philippines", "text": term})
            jobs.extend(parse_kalibrr(r.json()))
        return apply_limit(jobs, limit, self.cfg)
