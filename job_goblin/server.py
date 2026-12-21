"""Local GUI backend: a thin FastAPI layer over the same modules the CLI uses.

Binds to 127.0.0.1 only. Long jobs (scrape, score, insights, AI calls) run in background
threads and are polled through /api/tasks/{id}. Nothing here ever presses Submit on an application.
"""
from __future__ import annotations

import json
import logging
import os
import subprocess
import sys
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Optional

import yaml
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlmodel import func, select

from . import config, db, fit, llm
from .apply import tracker
from .models import (APPLICATION_STATUSES, OUTREACH_CHANNELS, OUTREACH_STATUSES, Application, Job,
                     Outreach, Preferences, Profile, UsageLog, utcnow)

log = logging.getLogger(__name__)
WEB_DIR = Path(__file__).parent / "web"
INSIGHTS_PATH = config.DATA_DIR / "insights.json"
ALLOWED_HOSTS = {"127.0.0.1", "localhost", "::1", "testserver"}

app = FastAPI(title="Job Goblin", docs_url=None, redoc_url=None)


@app.middleware("http")
async def local_only(request: Request, call_next):
    """Refuse foreign Host headers (DNS rebinding) and cross-site state changes."""
    if (request.url.hostname or "") not in ALLOWED_HOSTS:
        return JSONResponse({"detail": "forbidden host"}, status_code=403)
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        if origin:
            from urllib.parse import urlparse
            if (urlparse(origin).hostname or "") not in ALLOWED_HOSTS:
                return JSONResponse({"detail": "forbidden origin"}, status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"  # always revalidate; this is a local app
    return response


# ---------------------------------------------------------------- background tasks

TASKS: dict[str, dict] = {}


def start_task(kind: str, fn: Callable[[], Any]) -> dict:
    for t in TASKS.values():
        if t["kind"] == kind and t["status"] == "running":
            return t  # one of each kind at a time
    t = {"id": uuid.uuid4().hex[:10], "kind": kind, "status": "running", "result": None,
         "error": "", "started": time.time(), "finished": None}
    TASKS[t["id"]] = t

    def runner():
        try:
            t["result"] = fn()
            t["status"] = "done"
        except config.ConfigError as e:
            t["status"], t["error"] = "error", str(e)
        except Exception as e:  # surfaced to the UI, never swallowed
            log.exception("task %s failed", kind)
            t["status"], t["error"] = "error", f"{type(e).__name__}: {e}"
        t["finished"] = time.time()

    threading.Thread(target=runner, daemon=True).start()
    return t


@app.get("/api/tasks/{task_id}")
def get_task(task_id: str):
    t = TASKS.get(task_id)
    if not t:
        raise HTTPException(404, "unknown task")
    return t


@app.get("/api/tasks")
def list_tasks():
    return sorted(TASKS.values(), key=lambda t: t["started"], reverse=True)[:10]


# ---------------------------------------------------------------- helpers

def _iso(d: datetime | None) -> str | None:
    return d.isoformat() if d else None


def try_profile() -> Optional[Profile]:
    """The cached profile, never calling the model."""
    if config.PROFILE_PATH.exists():
        return Profile(**json.loads(config.PROFILE_PATH.read_text()))
    return None


def need_key() -> None:
    try:
        config.model_name()  # also rejects a bad JOB_GOBLIN_PROVIDER / JOB_GOBLIN_MODEL
        ok = config.has_key()
    except config.ConfigError as e:
        raise HTTPException(400, str(e))
    if not ok:
        raise HTTPException(400, f"Add your {config.provider_info()['label']} API key in Settings first.")


def _ai_status() -> dict:
    """Never raises: a bad setting must not take down the whole GUI."""
    try:
        info = config.provider_info()
    except config.ConfigError:
        return {"has_key": False, "provider_label": "AI", "model": "check JOB_GOBLIN_PROVIDER in .env"}
    try:
        model = config.model_name()
    except config.ConfigError:
        model = "check JOB_GOBLIN_MODEL in .env"
    return {"has_key": config.has_key(), "provider_label": info["label"], "model": model}


def _salary(j: Job) -> str:
    if not (j.salary_min or j.salary_max):
        return ""
    lo, hi = j.salary_min or j.salary_max, j.salary_max or j.salary_min
    fmt = lambda v: f"{v/1000:.0f}k" if v >= 10000 else f"{v:.0f}"
    cur = j.currency or ""
    return f"{cur} {fmt(lo)}" if lo == hi else f"{cur} {fmt(lo)}–{fmt(hi)}"


def _safe_url(u: str) -> str:
    """Scraped links are untrusted: only http(s) may become an href (blocks javascript: URLs)."""
    return u if (u or "").lower().startswith(("http://", "https://")) else ""


def job_out(j: Job, status: str | None = None) -> dict:
    return {"id": j.id, "title": j.title, "company": j.company, "location": j.location,
            "remote": j.remote, "region": j.region, "source": j.source, "url": _safe_url(j.url),
            "score": j.score, "internship": j.is_internship, "salary": _salary(j),
            "posted_at": _iso(j.posted_at), "first_seen": _iso(j.first_seen),
            "skills": j.skill_list()[:8], "status": status,
            "trust_tier": j.trust_tier, "flags": j.active_flags()}


# ---------------------------------------------------------------- status / overview

@app.get("/api/status")
def status():
    prof = try_profile()
    with db.session() as s:
        total = s.exec(select(func.count()).select_from(Job)).one()
        scored = s.exec(select(func.count()).select_from(Job).where(Job.score != None)).one()  # noqa: E711
        good = s.exec(select(func.count()).select_from(Job).where(Job.score >= _min_score())).one()
        by_status = dict(s.exec(select(Application.status, func.count()).group_by(Application.status)).all())
        calls, cost = s.exec(select(func.count(), func.coalesce(func.sum(UsageLog.cost_usd), 0.0))
                             .select_from(UsageLog)).one()
    return {**_ai_status(), "has_resume": config.RESUME_PATH.exists(), "has_profile": prof is not None,
            "min_score": _min_score(),
            "profile": ({"name": prof.full_name, "headline": prof.headline, "skills": prof.skills,
                         "years": prof.years_experience, "location": prof.location,
                         "education": prof.education} if prof else None),
            "jobs": {"total": total, "scored": scored, "good": good},
            "applications": {st: by_status.get(st, 0) for st in APPLICATION_STATUSES},
            "usage": {"calls": calls, "cost_usd": round(cost, 4)},
            "outreach": _outreach_counts()}


def _min_score() -> int:
    return int((config.load_config().get("scoring") or {}).get("min_score", 60))


# ---------------------------------------------------------------- jobs

@app.get("/api/jobs")
def list_jobs():
    with db.session() as s:
        statuses = dict(s.exec(select(Application.job_id, Application.status)).all())
        jobs = s.exec(select(Job).order_by(Job.score.desc(), Job.first_seen.desc()).limit(3000)).all()
        return [job_out(j, statuses.get(j.id)) for j in jobs]


@app.get("/api/jobs/{job_id}")
def get_job(job_id: int):
    with db.session() as s:
        j = s.get(Job, job_id)
        if not j:
            raise HTTPException(404, "no such job")
        a = s.exec(select(Application).where(Application.job_id == job_id)).first()
        out = job_out(j, a.status if a else None)
        out.update(description=j.description[:12000], reasons=j.reasons(), missing=j.missing(),
                   match=fit.breakdown(j, fit.load_preferences()),
                   all_skills=j.skill_list(), ats=j.ats,
                   application=({"status": a.status, "cover_letter": a.cover_letter,
                                 "answers": json.loads(a.answers or "{}"), "notes": a.notes,
                                 "updated_at": _iso(a.updated_at)} if a else None))
        return out


class AppPatch(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    cover_letter: Optional[str] = None


@app.patch("/api/jobs/{job_id}/application")
def patch_application(job_id: int, body: AppPatch):
    with db.session() as s:
        if not s.get(Job, job_id):
            raise HTTPException(404, "no such job")
        a = tracker.get_or_create(s, job_id)
        if body.status is not None:
            if body.status not in APPLICATION_STATUSES:
                raise HTTPException(422, f"status must be one of {APPLICATION_STATUSES}")
            a.status = body.status
        if body.notes is not None:
            a.notes = body.notes
        if body.cover_letter is not None:
            a.cover_letter = body.cover_letter
        from .models import utcnow
        a.updated_at = utcnow()
        s.add(a)
        s.commit()
        return {"status": a.status}


@app.delete("/api/jobs/{job_id}/application")
def drop_application(job_id: int):
    with db.session() as s:
        a = s.exec(select(Application).where(Application.job_id == job_id)).first()
        if a:
            s.delete(a)
            s.commit()
    return {"ok": True}


@app.post("/api/jobs/{job_id}/prepare")
def prepare(job_id: int):
    need_key()
    if not config.RESUME_PATH.exists() and try_profile() is None:
        raise HTTPException(400, "Upload your resume in Profile first.")

    def work():
        from .apply import tailor
        from .profile import load_profile
        llm._client = None
        profile = load_profile()
        with db.session() as s:
            job = s.get(Job, job_id)
            letter, answers = tailor.prepare(job, profile)
            tracker.save_materials(s, job_id, letter, answers)
        return {"job_id": job_id}
    return start_task(f"prepare-{job_id}", work)


class ApplyBody(BaseModel):
    confirm_flagged: bool = False


@app.post("/api/jobs/{job_id}/flags/{code}/dismiss")
def dismiss_flag(job_id: int, code: str):
    """Hide one red flag on one job. A re-scrape never brings it back."""
    with db.session() as s:
        j = s.get(Job, job_id)
        if not j:
            raise HTTPException(404, "no such job")
        if code not in {f.get("code") for f in j.active_flags()}:
            raise HTTPException(404, "no such flag on this job")
        j.flags_dismissed = json.dumps([*json.loads(j.flags_dismissed or "[]"), code])
        s.add(j)
        s.commit()
        return {"flags": j.active_flags()}


@app.post("/api/jobs/{job_id}/apply")
def open_form(job_id: int, body: ApplyBody | None = None):
    """Launch the review-then-submit browser in its own process. It stops before Submit.
    A job with active red flags needs confirm_flagged."""
    confirm = bool(body and body.confirm_flagged)
    with db.session() as s:
        j = s.get(Job, job_id)
        if not j:
            raise HTTPException(404, "no such job")
        if j.active_flags() and not confirm:
            raise HTTPException(409, {"message": "This job has red flags; confirm to continue.",
                                      "flags": j.active_flags()})
        a = s.exec(select(Application).where(Application.job_id == job_id)).first()
        if not (a and a.cover_letter):
            need_key()
    cmd = [sys.executable, "-m", "job_goblin.cli", "apply", str(job_id)]
    if confirm:
        cmd.append("--confirm-flagged")
    proc = subprocess.Popen(cmd, cwd=str(config.ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return {"pid": proc.pid}


# ---------------------------------------------------------------- pipeline actions

class ScrapeBody(BaseModel):
    limit: Optional[int] = 20
    sources: Optional[list[str]] = None


@app.post("/api/scrape")
def scrape(body: ScrapeBody):
    def work():
        from .pipeline import run_scrape
        res = run_scrape(limit=body.limit, only=body.sources or None)
        return [{"name": r.name, "fetched": r.fetched, "new": r.new, "error": r.error} for r in res.sources]
    return start_task("scrape", work)


@app.post("/api/score")
def score(rescore: bool = False):
    need_key()

    def work():
        from .matching import score_new_jobs
        from .profile import load_profile
        llm._client = None
        profile = load_profile()
        with db.session() as s:
            return {"scored": score_new_jobs(s, profile, config.load_config(), None, rescore)}
    return start_task("score", work)


# ---------------------------------------------------------------- profile / resume / key

@app.post("/api/resume")
async def upload_resume(file: UploadFile = File(...)):
    data = await file.read()
    if not data.startswith(b"%PDF"):
        raise HTTPException(422, "That file is not a PDF.")
    if len(data) > 10_000_000:
        raise HTTPException(422, "PDF is larger than 10 MB.")
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    config.RESUME_PATH.write_bytes(data)
    return {"ok": True, "bytes": len(data)}


@app.post("/api/profile/build")
def build_profile():
    need_key()
    if not config.RESUME_PATH.exists():
        raise HTTPException(400, "Upload your resume first.")

    def work():
        from .profile import build_profile as bp
        llm._client = None
        p = bp(force=True)
        return {"name": p.full_name, "skills": len(p.skills)}
    return start_task("profile", work)


class ProfilePatch(BaseModel):
    headline: Optional[str] = None
    skills: Optional[list[str]] = None
    target_roles: Optional[list[str]] = None


@app.patch("/api/profile")
def patch_profile(body: ProfilePatch):
    p = try_profile()
    if p is None:
        raise HTTPException(400, "Build your profile from a resume first.")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    config.PROFILE_PATH.write_text(p.model_dump_json(indent=2))
    return {"ok": True}


class KeyBody(BaseModel):
    key: str


@app.put("/api/settings/key")
def save_key(body: KeyBody):
    """Save a key and switch to the provider it belongs to (told apart by its prefix)."""
    key = body.key.strip()
    name = next((n for n, p in config.PROVIDERS.items() if key.startswith(p["key_prefix"])), None)
    if not name or len(key) < 20 or any(c.isspace() for c in key):
        known = " or ".join(f"{p['key_prefix']} ({p['label']})" for p in config.PROVIDERS.values())
        raise HTTPException(422, f"That does not look like an API key. It should start with {known}.")
    new = {config.PROVIDERS[name]["key_var"]: key, "JOB_GOBLIN_PROVIDER": name}
    env = config.ROOT / ".env"
    lines = env.read_text().splitlines() if env.exists() else []
    lines = [ln for ln in lines if ln.split("=", 1)[0] not in new]
    lines += [f"{k}={v}" for k, v in new.items()]
    env.touch(mode=0o600)
    env.chmod(0o600)
    env.write_text("\n".join(lines) + "\n")
    os.environ.update(new)
    llm._client = None
    return {"has_key": True}


# ---------------------------------------------------------------- preferences (data/preferences.json)

@app.get("/api/preferences")
def get_preferences():
    return fit.load_preferences()


@app.put("/api/preferences")
def put_preferences(body: Preferences):
    fit.save_preferences(body)
    return body


# ---------------------------------------------------------------- settings (config.yaml)

SETTINGS_KEYS = ["target_roles", "keywords", "exclude_title_keywords", "include_internships",
                 "sources", "scoring", "ats_boards"]


@app.get("/api/settings")
def get_settings():
    cfg = config.load_config()
    return {k: cfg.get(k) for k in SETTINGS_KEYS}


@app.put("/api/settings")
def put_settings(body: dict):
    cfg = dict(config.load_config())
    for k in SETTINGS_KEYS:
        if k in body:
            cfg[k] = body[k]
    bak = config.CONFIG_PATH.with_suffix(".yaml.bak")
    bak.write_text(config.CONFIG_PATH.read_text())
    config.CONFIG_PATH.write_text("# Written by the Job Goblin GUI. Previous version: config.yaml.bak\n"
                                  + yaml.safe_dump(cfg, sort_keys=False, allow_unicode=True))
    config.load_config.cache_clear()
    return {"ok": True}


# ---------------------------------------------------------------- insights

@app.get("/api/insights")
def get_insights():
    from .insights import build_report
    prof = try_profile()
    with db.session() as s:
        report = build_report(s, prof or Profile(), 30)
        extracted = s.exec(select(func.count()).select_from(Job).where(Job.skills != None)).one()  # noqa: E711
    cached = json.loads(INSIGHTS_PATH.read_text()) if INSIGHTS_PATH.exists() else {}
    report.update(summary=cached.get("summary", ""), summary_at=cached.get("at"),
                  extracted=extracted, has_profile=prof is not None)
    return report


@app.post("/api/insights/refresh")
def refresh_insights():
    need_key()

    def work():
        from .insights import run_insights
        from .profile import load_profile
        llm._client = None
        profile = load_profile()
        with db.session() as s:
            report = run_insights(s, profile, 30)
        INSIGHTS_PATH.write_text(json.dumps({"summary": report["summary"],
                                             "at": datetime.now().astimezone().isoformat()}))
        return {"ok": True}
    return start_task("insights", work)


@app.get("/api/usage")
def usage():
    with db.session() as s:
        rows = s.exec(select(UsageLog.purpose, func.count(), func.sum(UsageLog.cost_usd))
                      .group_by(UsageLog.purpose)).all()
    return [{"purpose": p, "calls": c, "cost_usd": round(x or 0, 4)} for p, c, x in rows]




# ---------------------------------------------------------------- outreach (cold calls, emails, messages)

def _outreach_counts() -> dict:
    from .outreach import is_due
    with db.session() as s:
        rows = s.exec(select(Outreach)).all()
    return {"total": len(rows), "due": sum(is_due(o) for o in rows),
            "planned": sum(o.status == "planned" for o in rows)}


def _clean(v: str | None, n: int) -> str:
    return (v or "").strip()[:n]


def outreach_out(o: Outreach, job_title: str = "") -> dict:
    from .outreach import is_due
    return {"id": o.id, "job_id": o.job_id, "job_title": job_title, "company": o.company,
            "contact_name": o.contact_name, "contact_role": o.contact_role,
            "contact_email": o.contact_email, "contact_phone": o.contact_phone,
            "channel": o.channel, "status": o.status, "attempts": o.attempts,
            "last_contacted_at": _iso(o.last_contacted_at), "follow_up_on": o.follow_up_on,
            "due": is_due(o), "notes": o.notes, "call_script": o.call_script, "voicemail": o.voicemail,
            "email_subject": o.email_subject, "email_body": o.email_body,
            "linkedin_note": o.linkedin_note, "follow_up_text": o.follow_up_text,
            "updated_at": _iso(o.updated_at)}


class OutreachIn(BaseModel):
    company: str
    job_id: Optional[int] = None
    contact_name: str = ""
    contact_role: str = ""
    contact_email: str = ""
    contact_phone: str = ""
    channel: str = "call"


class OutreachPatch(BaseModel):
    company: Optional[str] = None
    contact_name: Optional[str] = None
    contact_role: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    channel: Optional[str] = None
    status: Optional[str] = None
    follow_up_on: Optional[str] = None
    notes: Optional[str] = None
    call_script: Optional[str] = None
    voicemail: Optional[str] = None
    email_subject: Optional[str] = None
    email_body: Optional[str] = None
    linkedin_note: Optional[str] = None
    follow_up_text: Optional[str] = None


TEXT_LIMITS = {"company": 200, "contact_name": 120, "contact_role": 120, "contact_email": 200,
               "contact_phone": 60, "notes": 6000, "call_script": 4000, "voicemail": 1500,
               "email_subject": 200, "email_body": 4000, "linkedin_note": 400, "follow_up_text": 2000}


def _check_email(v: str) -> None:
    import re
    if v and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", v):
        raise HTTPException(422, "That email address does not look right.")


@app.get("/api/outreach")
def list_outreach():
    with db.session() as s:
        titles = {j.id: j.title for j in s.exec(select(Job)).all()}
        rows = s.exec(select(Outreach).order_by(Outreach.updated_at.desc())).all()
        return [outreach_out(o, titles.get(o.job_id, "")) for o in rows]


@app.post("/api/outreach")
def create_outreach(body: OutreachIn):
    company = _clean(body.company, 200)
    if not company:
        raise HTTPException(422, "Add a company name.")
    if body.channel not in OUTREACH_CHANNELS:
        raise HTTPException(422, f"channel must be one of {OUTREACH_CHANNELS}")
    email = _clean(body.contact_email, 200)
    _check_email(email)
    with db.session() as s:
        title = ""
        if body.job_id is not None:
            j = s.get(Job, body.job_id)
            if not j:
                raise HTTPException(404, "no such job")
            title = j.title
        o = Outreach(job_id=body.job_id, company=company, contact_name=_clean(body.contact_name, 120),
                     contact_role=_clean(body.contact_role, 120), contact_email=email,
                     contact_phone=_clean(body.contact_phone, 60), channel=body.channel)
        s.add(o)
        s.commit()
        s.refresh(o)
        return outreach_out(o, title)


@app.patch("/api/outreach/{oid}")
def patch_outreach(oid: int, body: OutreachPatch):
    data = body.model_dump(exclude_none=True)
    if "status" in data and data["status"] not in OUTREACH_STATUSES:
        raise HTTPException(422, f"status must be one of {OUTREACH_STATUSES}")
    if "channel" in data and data["channel"] not in OUTREACH_CHANNELS:
        raise HTTPException(422, f"channel must be one of {OUTREACH_CHANNELS}")
    if "follow_up_on" in data and data["follow_up_on"]:
        from datetime import date
        try:
            date.fromisoformat(data["follow_up_on"])
        except ValueError:
            raise HTTPException(422, "Follow-up date must look like 2026-12-31.")
    if "contact_email" in data:
        data["contact_email"] = data["contact_email"].strip()
        _check_email(data["contact_email"])
    with db.session() as s:
        o = s.get(Outreach, oid)
        if not o:
            raise HTTPException(404, "no such outreach")
        for k, v in data.items():
            setattr(o, k, v if k in ("status", "channel", "follow_up_on") else _clean(v, TEXT_LIMITS[k]))
        if not o.company:
            raise HTTPException(422, "Company can't be empty.")
        o.updated_at = utcnow()
        s.add(o)
        s.commit()
        s.refresh(o)
        return outreach_out(o)


@app.delete("/api/outreach/{oid}")
def delete_outreach(oid: int):
    with db.session() as s:
        o = s.get(Outreach, oid)
        if o:
            s.delete(o)
            s.commit()
    return {"ok": True}


class LogBody(BaseModel):
    kind: str = "call"          # call | voicemail | email | message
    days: int = 5               # follow up in N days


@app.post("/api/outreach/{oid}/log")
def log_attempt(oid: int, body: LogBody):
    """Record that you reached out, and schedule the follow-up."""
    from .outreach import follow_up_date
    if body.kind not in ("call", "voicemail", "email", "message"):
        raise HTTPException(422, "kind must be call, voicemail, email or message")
    with db.session() as s:
        o = s.get(Outreach, oid)
        if not o:
            raise HTTPException(404, "no such outreach")
        o.attempts += 1
        o.last_contacted_at = utcnow()
        if o.status == "planned":
            o.status = "contacted"
        o.follow_up_on = follow_up_date(body.days)
        line = f"{datetime.now().date().isoformat()}  {body.kind} (attempt {o.attempts})"
        o.notes = (o.notes + "\n" if o.notes else "") + line
        o.updated_at = utcnow()
        s.add(o)
        s.commit()
        s.refresh(o)
        return outreach_out(o)


@app.post("/api/outreach/{oid}/generate")
def generate_outreach(oid: int):
    need_key()
    if try_profile() is None and not config.RESUME_PATH.exists():
        raise HTTPException(400, "Upload your resume in Profile first.")
    with db.session() as s:
        if not s.get(Outreach, oid):
            raise HTTPException(404, "no such outreach")

    def work():
        from .outreach import generate_pack
        from .profile import load_profile
        llm._client = None
        profile = load_profile()
        with db.session() as s:
            o = s.get(Outreach, oid)
            job = s.get(Job, o.job_id) if o.job_id else None
            pack = generate_pack(o, job, profile)
            o.call_script, o.voicemail = pack["call_script"], pack["voicemail"]
            o.email_subject, o.email_body = pack["email_subject"], pack["email_body"]
            o.linkedin_note, o.follow_up_text = pack["linkedin_note"], pack["follow_up_text"]
            o.updated_at = utcnow()
            s.add(o)
            s.commit()
        return {"id": oid}
    return start_task(f"outreach-{oid}", work)

# static frontend last, so /api wins
app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")
