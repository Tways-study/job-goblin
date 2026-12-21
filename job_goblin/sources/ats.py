"""Greenhouse / Lever / Ashby / Workable public board JSON APIs."""
from __future__ import annotations

import logging
import re

from ..models import JobIn
from .base import Source, apply_limit, html_to_text, parse_dt

log = logging.getLogger(__name__)

TECH_TITLE = re.compile(
    r"engineer|developer|software|intern|data|devops|sre|backend|frontend|front-end|back-end|"
    r"full.?stack|machine learning|\bml\b|\bai\b|qa|security|platform|mobile|ios|android|"
    r"programmer|analyst|science", re.I)


def _remote(loc: str) -> bool:
    return "remote" in (loc or "").lower()


def parse_greenhouse(payload: dict, slug: str) -> list[JobIn]:
    out = []
    for j in payload.get("jobs", []):
        loc = (j.get("location") or {}).get("name", "")
        out.append(JobIn(
            source="greenhouse", external_id=str(j.get("id", "")), title=j.get("title", ""),
            company=j.get("company_name") or slug, location=loc, remote=_remote(loc),
            url=j.get("absolute_url", ""), description=html_to_text(j.get("content", "")),
            posted_at=parse_dt(j.get("updated_at") or j.get("first_published")),
            ats="greenhouse", region="remote"))
    return out


def parse_lever(payload: list, slug: str) -> list[JobIn]:
    out = []
    for j in payload or []:
        cat = j.get("categories") or {}
        loc = cat.get("location", "") or ""
        out.append(JobIn(
            source="lever", external_id=str(j.get("id", "")), title=j.get("text", ""),
            company=slug, location=loc,
            remote=_remote(loc) or (j.get("workplaceType") == "remote"),
            url=j.get("hostedUrl", ""), description=j.get("descriptionPlain") or html_to_text(j.get("description", "")),
            posted_at=parse_dt(j.get("createdAt")), ats="lever", region="remote"))
    return out


def parse_ashby(payload: dict, slug: str) -> list[JobIn]:
    out = []
    for j in payload.get("jobs", []):
        if j.get("isListed") is False:
            continue
        loc = j.get("location", "") or ""
        out.append(JobIn(
            source="ashby", external_id=str(j.get("id", "")), title=j.get("title", ""),
            company=slug, location=loc, remote=bool(j.get("isRemote")) or _remote(loc),
            url=j.get("jobUrl", ""), description=j.get("descriptionPlain") or html_to_text(j.get("descriptionHtml", "")),
            posted_at=parse_dt(j.get("publishedAt")), ats="ashby", region="remote"))
    return out


def parse_workable(payload: dict, slug: str) -> list[JobIn]:
    """Workable's public widget endpoint: {"name": <employer>, "jobs": [...]}."""
    company = (payload or {}).get("name") or slug
    out = []
    for j in (payload or {}).get("jobs") or []:
        country = j.get("country") or ""
        loc = ", ".join(x for x in (j.get("city"), country) if x)
        out.append(JobIn(
            source="workable", external_id=str(j.get("shortcode", "")), title=j.get("title", ""),
            company=company, location=loc, remote=bool(j.get("telecommuting")),
            url=j.get("url") or j.get("shortlink") or "", description=html_to_text(j.get("description", "")),
            posted_at=parse_dt(j.get("published_on") or j.get("created_at")), ats="workable",
            region="ph" if country.lower() == "philippines" else "remote"))
    return out


class AtsSource(Source):
    name = "ats"

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        boards = self.cfg.get("ats_boards") or {}
        jobs: list[JobIn] = []
        specs = [
            ("greenhouse", "https://boards-api.greenhouse.io/v1/boards/{}/jobs?content=true", parse_greenhouse),
            ("lever", "https://api.lever.co/v0/postings/{}?mode=json", parse_lever),
            ("ashby", "https://api.ashbyhq.com/posting-api/job-board/{}", parse_ashby),
            ("workable", "https://apply.workable.com/api/v1/widget/accounts/{}?details=true", parse_workable),
        ]
        for kind, tmpl, parser in specs:
            for slug in boards.get(kind) or []:
                try:  # one broken board must not stop the others
                    got = parser(self.get(tmpl.format(slug)).json(), slug)
                    got = [j for j in got if TECH_TITLE.search(j.title)]
                    log.info("ats/%s/%s: %d tech jobs", kind, slug, len(got))
                    jobs.extend(got)
                except Exception as e:
                    log.warning("ats/%s/%s failed: %s", kind, slug, e)
        return apply_limit(jobs, limit, self.cfg)
