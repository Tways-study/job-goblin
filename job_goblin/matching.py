"""Stage 1: free keyword prefilter. Stage 2: the model scores only the top N (structured JSON)."""
from __future__ import annotations

import json
import logging
import re

from sqlmodel import Session, select

from . import llm
from .models import Job, Profile
from .profile import profile_context

log = logging.getLogger(__name__)

SYSTEM = ("You are a precise technical recruiter scoring how well a job fits a candidate. "
          "Score 0-100 (100 = ideal). Be honest and calibrated: penalize missing must-have skills, "
          "seniority mismatch, and irrelevant domains. Reasons must be short, concrete bullet strings. "
          "Also rate 'skills' (how well the candidate's skills and experience fit) and 'culture' "
          "(wellbeing, benefits, flexibility and culture, judged only from what this posting says; "
          "use not_mentioned if it says nothing). Each note is one short sentence.")

RATINGS = ["excellent", "good", "fair", "limited"]
CULTURE_RATINGS = RATINGS + ["not_mentioned"]


def _rating_schema(allowed: list[str]) -> dict:
    return {"type": "object", "properties": {"rating": {"type": "string", "enum": allowed},
                                             "note": {"type": "string"}},
            "required": ["rating", "note"]}

SCHEMA = {
    "type": "object",
    "properties": {
        "score": {"type": "integer", "minimum": 0, "maximum": 100},
        "reasons": {"type": "array", "items": {"type": "string"}, "maxItems": 5},
        "missing_skills": {"type": "array", "items": {"type": "string"}, "maxItems": 10},
        "skills": _rating_schema(RATINGS),
        "culture": _rating_schema(CULTURE_RATINGS),
    },
    "required": ["score", "reasons", "missing_skills", "skills", "culture"],
}


def _words(text: str) -> str:
    return " " + re.sub(r"[^a-z0-9+#.]+", " ", (text or "").lower()) + " "


def prefilter_score(job: Job, profile_skills: list[str], cfg: dict) -> float:
    """Cheap relevance score. Returns -1 when the title is excluded."""
    title = _words(job.title)
    body = _words(job.description[:4000])
    for bad in cfg.get("exclude_title_keywords") or []:
        if _words(bad).strip() and _words(bad) in title:
            return -1.0
    s = 0.0
    for role in cfg.get("target_roles") or []:
        toks = [t for t in _words(role).split() if t not in {"intern", "internship"}]
        if toks and all(f" {t} " in title for t in toks):
            s += 5
        elif toks:
            s += 2 * sum(f" {t} " in title for t in toks) / len(toks)
    for kw in cfg.get("keywords") or []:
        k = f" {_words(kw).strip()} "
        s += 1.0 * (k in title) + 0.5 * (k in body)
    for sk in profile_skills:
        k = f" {_words(sk).strip()} "
        if k.strip() and k in body:
            s += 0.75
    if job.is_internship and cfg.get("include_internships", True):
        s += 2
    return s


def select_for_scoring(jobs: list[Job], profile_skills: list[str], cfg: dict, top_n: int) -> list[Job]:
    scored = []
    for j in jobs:
        if j.hard_flags():  # likely scam: spend no AI call on it
            continue
        j.prefilter_score = prefilter_score(j, profile_skills, cfg)
        if j.prefilter_score >= 0:
            scored.append(j)
    scored.sort(key=lambda j: j.prefilter_score, reverse=True)
    return scored[:top_n]


def _ratings(reply: dict) -> dict:
    """Keep only well-formed ratings: model output is not trusted."""
    out = {}
    for key, allowed in (("skills", RATINGS), ("culture", CULTURE_RATINGS)):
        v = reply.get(key)
        if isinstance(v, dict) and v.get("rating") in allowed:
            out[key] = {"rating": v["rating"], "note": str(v.get("note") or "")[:300]}
    return out


def score_job(job: Job, profile: Profile) -> tuple[int, list[str], list[str], dict]:
    user = (f"JOB\nTitle: {job.title}\nCompany: {job.company}\nLocation: {job.location}\n"
            f"Internship: {job.is_internship}\n\nDescription:\n{job.description[:5000]}")
    r = llm.call_json("score", SYSTEM, user, SCHEMA, cached_context=profile_context(profile),
                      max_tokens=900)
    score = max(0, min(100, int(r.get("score", 0))))
    return score, list(r.get("reasons", [])), list(r.get("missing_skills", [])), _ratings(r)


def score_new_jobs(s: Session, profile: Profile, cfg: dict, top_n: int | None = None,
                   rescore: bool = False) -> int:
    top_n = top_n or (cfg.get("scoring") or {}).get("prefilter_top_n", 40)
    q = select(Job) if rescore else select(Job).where(Job.score == None)  # noqa: E711
    jobs = select_for_scoring(list(s.exec(q).all()), profile.skills, cfg, top_n)
    done = 0
    for j in jobs:
        try:
            j.score, reasons, missing, ratings = score_job(j, profile)
            j.match_breakdown = json.dumps(ratings)
            j.score_reasons, j.missing_skills = json.dumps(reasons), json.dumps(missing)
            s.add(j)
            s.commit()
            done += 1
        except Exception as e:
            log.warning("scoring job %s failed: %s", j.id, e)
    return done
