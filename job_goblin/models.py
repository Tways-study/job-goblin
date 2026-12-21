from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator
from sqlmodel import Field as SField
from sqlmodel import SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def norm(s: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def job_hash(company: str, title: str, location: str) -> str:
    return hashlib.sha1(f"{norm(company)}|{norm(title)}|{norm(location)}".encode()).hexdigest()


_INTERN_RE = re.compile(r"\b(intern|internship|trainee|ojt|practicum|co-?op|apprentice(?:ship)?|work immersion)\b", re.I)
_NOT_INTERN_RE = re.compile(r"\b(management trainee|graduate (?:program|programme|trainee))\b", re.I)


def is_internship_title(title: str) -> bool:
    """Fixed-term, learner-oriented roles (OJT, practicum, co-op...). Management-trainee and
    graduate programs are full-time entry-level roles, not internships."""
    t = title or ""
    return bool(_INTERN_RE.search(t)) and not _NOT_INTERN_RE.search(t)


class JobIn(BaseModel):
    """Normalized job produced by every source."""
    source: str
    external_id: str = ""
    title: str
    company: str
    location: str = ""
    remote: bool = False
    url: str
    description: str = ""
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    currency: str = ""
    salary_period: str = ""  # yearly | monthly | weekly | daily | hourly | "" unknown
    posted_at: Optional[datetime] = None
    ats: str = ""            # greenhouse | lever | ashby | ""
    region: str = "ph"       # ph | remote

    @property
    def is_internship(self) -> bool:
        return is_internship_title(self.title)

    @property
    def hash(self) -> str:
        return job_hash(self.company, self.title, self.location)


class Job(SQLModel, table=True):
    id: Optional[int] = SField(default=None, primary_key=True)
    hash: str = SField(index=True, unique=True)
    source: str
    external_id: str = ""
    title: str
    company: str
    location: str = ""
    remote: bool = False
    url: str
    description: str = ""
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    currency: str = ""
    salary_period: str = ""
    posted_at: Optional[datetime] = None
    ats: str = ""
    region: str = "ph"
    is_internship: bool = False
    first_seen: datetime = SField(default_factory=utcnow)
    prefilter_score: float = 0.0
    score: Optional[int] = None
    score_reasons: str = "[]"       # JSON list
    missing_skills: str = "[]"      # JSON list
    skills: Optional[str] = None    # JSON list once extracted (cached)
    match_breakdown: Optional[str] = None  # JSON: AI ratings for skills and culture
    trust_tier: str = ""            # verified | listed | unverified | "" (not checked yet)
    red_flags: str = "[]"           # JSON list of {code, severity, reason}
    flags_dismissed: str = "[]"     # JSON list of flag codes the user dismissed

    def reasons(self) -> list[str]:
        return json.loads(self.score_reasons or "[]")

    def missing(self) -> list[str]:
        return json.loads(self.missing_skills or "[]")

    def active_flags(self) -> list[dict]:
        gone = set(json.loads(self.flags_dismissed or "[]"))
        return [f for f in json.loads(self.red_flags or "[]") if f.get("code") not in gone]

    def hard_flags(self) -> list[dict]:
        return [f for f in self.active_flags() if f.get("severity") == "hard"]

    def breakdown(self) -> dict:
        return json.loads(self.match_breakdown or "{}")

    def skill_list(self) -> list[str]:
        return json.loads(self.skills) if self.skills else []


class Application(SQLModel, table=True):
    id: Optional[int] = SField(default=None, primary_key=True)
    job_id: int = SField(index=True, unique=True)
    status: str = "saved"  # saved | prepared | submitted | interview | rejected | offer
    cover_letter: str = ""
    answers: str = "{}"
    notes: str = ""
    updated_at: datetime = SField(default_factory=utcnow)


APPLICATION_STATUSES = ["saved", "prepared", "submitted", "interview", "rejected", "offer"]


class SkillSnapshot(SQLModel, table=True):
    id: Optional[int] = SField(default=None, primary_key=True)
    taken_at: datetime = SField(default_factory=utcnow)
    region: str = "all"
    skill: str
    count: int
    total_jobs: int


class UsageLog(SQLModel, table=True):
    id: Optional[int] = SField(default=None, primary_key=True)
    ts: datetime = SField(default_factory=utcnow)
    purpose: str
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_write_tokens: int = 0
    cost_usd: float = 0.0


class Profile(BaseModel):
    """Extracted from the resume. Kept local in data/profile.json."""
    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    links: list[str] = Field(default_factory=list)
    headline: str = ""
    skills: list[str] = Field(default_factory=list)
    experience_summary: str = ""
    years_experience: float = 0.0
    education: list[str] = Field(default_factory=list)
    target_roles: list[str] = Field(default_factory=list)
    resume_text: str = ""


class Preferences(BaseModel):
    """What the user wants from a job. Kept local in data/preferences.json."""
    target_pay: Optional[float] = Field(None, gt=0)  # monthly
    currency: Literal["PHP", "USD"] = "PHP"
    settings: list[Literal["remote", "hybrid", "onsite"]] = Field(default_factory=list)
    cities: list[str] = Field(default_factory=list)

    @field_validator("cities")
    @classmethod
    def _clean(cls, v: list[str]) -> list[str]:
        return [c.strip() for c in v if c.strip()]


OUTREACH_STATUSES = ["planned", "contacted", "replied", "meeting", "closed"]
OUTREACH_CHANNELS = ["call", "email", "linkedin"]


class Outreach(SQLModel, table=True):
    """One person (or company line) you plan to cold-call/email. Contact details are typed in by
    the user and stay in the local database."""
    id: Optional[int] = SField(default=None, primary_key=True)
    job_id: Optional[int] = SField(default=None, index=True)
    company: str
    contact_name: str = ""
    contact_role: str = ""
    contact_email: str = ""
    contact_phone: str = ""
    channel: str = "call"            # call | email | linkedin
    status: str = "planned"          # planned | contacted | replied | meeting | closed
    attempts: int = 0
    last_contacted_at: Optional[datetime] = None
    follow_up_on: str = ""           # YYYY-MM-DD or ""
    notes: str = ""
    call_script: str = ""
    voicemail: str = ""
    email_subject: str = ""
    email_body: str = ""
    linkedin_note: str = ""
    follow_up_text: str = ""
    created_at: datetime = SField(default_factory=utcnow)
    updated_at: datetime = SField(default_factory=utcnow)
