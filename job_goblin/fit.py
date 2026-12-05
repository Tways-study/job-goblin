"""The four match bars. Skills and culture come from the AI's stored ratings; pay and location are
plain rules against the user's local preferences, so changing a preference updates them for free."""
from __future__ import annotations

import re

from . import config
from .models import Job, Preferences

LABELS = {"excellent": "Excellent", "good": "Good", "fair": "Fair", "limited": "Limited",
          "not_mentioned": "Not mentioned"}
TO_MONTHLY = {"yearly": 1 / 12, "monthly": 1.0, "weekly": 52 / 12, "daily": 22.0, "hourly": 8 * 22.0}
SETTING_LABEL = {"remote": "remote", "hybrid": "hybrid", "onsite": "on-site"}


def load_preferences() -> Preferences:
    try:
        return Preferences.model_validate_json(config.PREFS_PATH.read_text())
    except (OSError, ValueError):  # missing, unreadable or hand-edited into something invalid
        return Preferences()


def save_preferences(prefs: Preferences) -> None:
    config.PREFS_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.PREFS_PATH.write_text(prefs.model_dump_json(indent=2))


def _bar(rating: str | None, note: str, label: str = "") -> dict:
    return {"rating": rating, "label": label or LABELS[rating], "note": note}


def _listed(job: Job) -> str:
    lo, hi = job.salary_min, job.salary_max
    if lo and hi:
        amount = f"{lo:,.0f} to {hi:,.0f}"
    else:
        amount = f"from {lo:,.0f}" if lo else f"up to {hi:,.0f}"
    period = f" {job.salary_period}" if job.salary_period in TO_MONTHLY else ""
    return f"{job.currency} {amount}{period}".strip()


def pay_bar(job: Job, prefs: Preferences) -> dict:
    if not (job.salary_min or job.salary_max):
        return _bar(None, "This posting doesn't list a salary.", "Not listed")
    listed = f"Lists {_listed(job)}."
    target = prefs.target_pay
    if not target:
        return _bar(None, f"{listed} Add your target pay under Profile.", "Set your target pay")
    want = f"You want {prefs.currency} {target:,.0f} monthly."
    factor = TO_MONTHLY.get(job.salary_period)
    if factor is None:
        return _bar(None, f"{listed} The pay period isn't known. {want}", "Can't compare")
    if job.currency.upper() != prefs.currency:
        return _bar(None, f"{listed} {want} Currencies aren't converted.", "Can't compare")
    low = (job.salary_min or 0) * factor
    high = (job.salary_max or 0) * factor
    if low >= target:
        rating = "excellent"
    elif not high:
        return _bar(None, f"{listed} {want} No upper figure is given.", "Can't compare")
    elif high >= target:
        rating = "good"
    elif high >= 0.8 * target:
        rating = "fair"
    else:
        rating = "limited"
    return _bar(rating, f"{listed} {want}")


def location_bar(job: Job, prefs: Preferences) -> dict:
    if re.search(r"\bhybrid\b", f"{job.title} {job.location}", re.I):
        setting = "hybrid"
    else:
        setting = "remote" if job.remote else "onsite"
    note = f"Listed as {SETTING_LABEL[setting]}" + (f" in {job.location}." if job.location else ".")
    if not (prefs.settings or prefs.cities):
        return _bar(None, f"{note} Add your work preferences under Profile.", "Set your preference")
    accepted = not prefs.settings or setting in prefs.settings
    in_city = any(re.search(rf"(?<!\w){re.escape(c)}(?!\w)", job.location, re.I) for c in prefs.cities)
    if accepted and (setting == "remote" or in_city):
        rating = "excellent"
    elif in_city or (accepted and not prefs.cities):
        rating = "fair"
    else:
        rating = "limited"
    return _bar(rating, note)


def _ai_bar(job: Job, key: str) -> dict:
    stored = job.breakdown().get(key)
    if not stored:
        return _bar(None, "Scoring the job with AI fills this in.", "Not scored yet")
    rating = stored["rating"]
    if rating == "not_mentioned":
        return _bar(None, stored["note"] or "The posting says nothing about this.", LABELS[rating])
    return _bar(rating, stored["note"])


def breakdown(job: Job, prefs: Preferences) -> list[dict]:
    parts = [("skills", "Skills & experience", _ai_bar(job, "skills")),
             ("pay", "Compensation", pay_bar(job, prefs)),
             ("culture", "Wellbeing & culture", _ai_bar(job, "culture")),
             ("location", "Location & work setting", location_bar(job, prefs))]
    return [{"key": key, "title": title, **bar} for key, title, bar in parts]
