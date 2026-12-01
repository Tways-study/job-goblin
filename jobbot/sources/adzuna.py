from __future__ import annotations

import logging
import os

from ..models import JobIn
from .base import Source, apply_limit, html_to_text, parse_dt, search_terms

log = logging.getLogger(__name__)


def parse_adzuna(payload: dict) -> list[JobIn]:
    out = []
    for j in payload.get("results", []):
        loc = (j.get("location") or {}).get("display_name", "")
        out.append(JobIn(
            source="adzuna", external_id=str(j.get("id", "")), title=j.get("title", ""),
            company=(j.get("company") or {}).get("display_name", ""), location=loc,
            remote="remote" in (j.get("title", "") + loc).lower(), url=j.get("redirect_url", ""),
            description=html_to_text(j.get("description", "")),
            salary_min=j.get("salary_min"), salary_max=j.get("salary_max"),
            currency="PHP" if j.get("salary_min") else "", posted_at=parse_dt(j.get("created")),
            region="ph"))
    return out


class AdzunaSource(Source):
    name = "adzuna"

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        app_id, key = os.getenv("ADZUNA_APP_ID", ""), os.getenv("ADZUNA_APP_KEY", "")
        if not (app_id and key):
            raise RuntimeError("ADZUNA_APP_ID / ADZUNA_APP_KEY not set in .env (free keys at developer.adzuna.com); skipped")
        country = (self.cfg.get("adzuna") or {}).get("country", "ph")
        per = min(limit or 20, 50)
        jobs: list[JobIn] = []
        for term in search_terms(self.cfg)[:6]:
            url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1"
            r = self.get(url, params={"app_id": app_id, "app_key": key, "what": term,
                                      "results_per_page": per, "content-type": "application/json"})
            jobs.extend(parse_adzuna(r.json()))
        return apply_limit(jobs, limit, self.cfg)
