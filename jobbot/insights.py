"""Skill demand, gap vs. your profile, salary stats, hiring companies, Claude summary."""
from __future__ import annotations

import json
import logging
import statistics
from collections import Counter
from datetime import timedelta

from sqlmodel import Session, select

from . import llm
from .models import Job, Profile, SkillSnapshot, utcnow
from .profile import profile_context

log = logging.getLogger(__name__)

EXTRACT_SYSTEM = ("Extract the concrete technical skills (languages, frameworks, tools, platforms, "
                  "methodologies) required or preferred in a job posting. Use short canonical names "
                  "(e.g. 'Python', 'React', 'AWS', 'PostgreSQL'). No soft skills.")
EXTRACT_SCHEMA = {"type": "object", "properties": {"skills": {"type": "array", "items": {"type": "string"}, "maxItems": 25}},
                  "required": ["skills"]}

ALIASES = {"js": "javascript", "node": "node.js", "nodejs": "node.js", "postgres": "postgresql",
           "k8s": "kubernetes", "reactjs": "react", "react.js": "react", "golang": "go",
           "ml": "machine learning", "ts": "typescript", "amazon web services": "aws"}


def norm_skill(s: str) -> str:
    k = s.strip().lower()
    return ALIASES.get(k, k)


def extract_skills(s: Session, max_jobs: int = 50) -> int:
    """Claude skill extraction, cached on the job row (never re-extracted)."""
    jobs = s.exec(select(Job).where(Job.skills == None).order_by(Job.score.desc())).all()  # noqa: E711
    n = 0
    for j in jobs[:max_jobs]:
        try:
            r = llm.call_json("skills", EXTRACT_SYSTEM, f"{j.title}\n\n{j.description[:4000]}",
                              EXTRACT_SCHEMA, max_tokens=400)
            j.skills = json.dumps(sorted({norm_skill(x) for x in r.get("skills", []) if x.strip()}))
            s.add(j)
            s.commit()
            n += 1
        except Exception as e:
            log.warning("skill extraction failed for job %s: %s", j.id, e)
    return n


def demand(jobs: list[Job], region: str | None = None) -> tuple[Counter, int]:
    sel = [j for j in jobs if j.skills and (region in (None, "all") or j.region == region)]
    c: Counter = Counter()
    for j in sel:
        c.update(set(j.skill_list()))
    return c, len(sel)


def gap(profile_skills: list[str], counter: Counter, total: int, top: int = 25) -> list[dict]:
    have = {norm_skill(s) for s in profile_skills}
    rows = []
    for skill, cnt in counter.most_common(top):
        rows.append({"skill": skill, "count": cnt, "pct": round(100 * cnt / total, 1) if total else 0.0,
                     "have": skill in have})
    return rows


def salary_stats(jobs: list[Job]) -> dict:
    """Median of midpoint salaries, per currency (never mix currencies)."""
    by: dict[str, list[float]] = {}
    for j in jobs:
        if j.salary_min or j.salary_max:
            lo, hi = j.salary_min or j.salary_max, j.salary_max or j.salary_min
            by.setdefault(j.currency or "?", []).append((lo + hi) / 2)
    return {cur: {"n": len(v), "median": statistics.median(v), "min": min(v), "max": max(v)}
            for cur, v in by.items()}


def top_companies(jobs: list[Job], n: int = 10) -> list[tuple[str, int]]:
    return Counter(j.company for j in jobs).most_common(n)


def trends(current: Counter, previous: dict[str, int]) -> dict[str, int]:
    """Change in job count per skill vs. the previous snapshot."""
    return {k: v - previous.get(k, 0) for k, v in current.items()}


def recent_jobs(s: Session, days: int = 30) -> list[Job]:
    cutoff = utcnow() - timedelta(days=days)
    return list(s.exec(select(Job).where(Job.first_seen >= cutoff)).all())


def save_snapshots(s: Session, jobs: list[Job]) -> None:
    for region in ("all", "ph", "remote"):
        c, total = demand(jobs, region)
        for skill, cnt in c.items():
            s.add(SkillSnapshot(region=region, skill=skill, count=cnt, total_jobs=total))
    s.commit()


def previous_snapshot(s: Session, region: str) -> dict[str, int]:
    rows = s.exec(select(SkillSnapshot).where(SkillSnapshot.region == region)
                  .order_by(SkillSnapshot.taken_at.desc())).all()
    if not rows:
        return {}
    latest = rows[0].taken_at
    # compare against the most recent snapshot strictly earlier than the latest one
    earlier = [r for r in rows if r.taken_at < latest]
    if not earlier:
        return {}
    t = earlier[0].taken_at
    return {r.skill: r.count for r in earlier if r.taken_at == t}


def build_report(s: Session, profile: Profile, days: int = 30) -> dict:
    jobs = recent_jobs(s, days)
    out = {"days": days, "regions": {}}
    for region in ("all", "ph", "remote"):
        c, total = demand(jobs, region)
        prev = previous_snapshot(s, region)
        # no earlier snapshot means there is nothing to compare against (not "everything grew")
        out["regions"][region] = {"total_jobs": total, "gap": gap(profile.skills, c, total),
                                  "trend": trends(c, prev) if prev else {}}
    out["salary"] = salary_stats(jobs)
    out["companies"] = top_companies(jobs)
    return out


def summarize(report: dict, profile: Profile) -> str:
    system = ("You are a candid career advisor for software engineering job seekers. Using the market "
              "data, write: (1) what to learn next, ranked, (2) which roles fit the candidate now, "
              "(3) PH vs remote differences. Be concise and specific; use bullet lists.")
    slim = {"regions": {r: {"total_jobs": v["total_jobs"], "top_skills": v["gap"][:15]}
                        for r, v in report["regions"].items()},
            "salary": report["salary"], "top_companies": report["companies"]}
    return llm.call_text("insights", system, json.dumps(slim), cached_context=profile_context(profile),
                         max_tokens=1200)


def run_insights(s: Session, profile: Profile, days: int = 30, extract_limit: int = 50) -> dict:
    extract_skills(s, extract_limit)
    report = build_report(s, profile, days)
    save_snapshots(s, recent_jobs(s, days))
    report["summary"] = summarize(report, profile)
    return report
