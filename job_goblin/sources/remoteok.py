from __future__ import annotations

from ..models import JobIn
from .base import Source, apply_limit, html_to_text, parse_dt

DEV_TAGS = {"dev", "engineer", "developer", "software", "backend", "frontend", "full stack",
            "python", "javascript", "react", "node", "java", "devops", "data", "machine learning",
            "mobile", "ios", "android", "typescript", "golang", "rust", "sql", "intern"}


def parse_remoteok(payload: list) -> list[JobIn]:
    out = []
    for j in payload or []:
        if not isinstance(j, dict) or "position" not in j:  # first element is a legal notice
            continue
        tags = {t.lower() for t in (j.get("tags") or [])}
        title = j.get("position", "")
        if not (tags & DEV_TAGS or any(k in title.lower() for k in ("engineer", "developer", "intern"))):
            continue
        out.append(JobIn(
            source="remoteok", external_id=str(j.get("id", "")), title=title,
            company=j.get("company", ""), location=j.get("location") or "Remote", remote=True,
            url=j.get("url") or j.get("apply_url", ""), description=html_to_text(j.get("description", "")),
            salary_min=j.get("salary_min") or None, salary_max=j.get("salary_max") or None,
            currency="USD" if j.get("salary_min") else "",
            salary_period="yearly" if j.get("salary_min") or j.get("salary_max") else "",
            posted_at=parse_dt(j.get("date") or j.get("epoch")),
            region="remote"))
    return out


class RemoteOKSource(Source):
    name = "remoteok"

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        jobs = parse_remoteok(self.get("https://remoteok.com/api").json())
        return apply_limit(jobs, limit, self.cfg)
