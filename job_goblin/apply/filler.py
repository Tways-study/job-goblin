"""Playwright form filler for Greenhouse / Lever / Ashby.

SAFETY: this module only fills fields and uploads files. It never clicks any button and never
submits a form. The browser is left open for the user to review and press Submit themselves.
"""
from __future__ import annotations

import logging
from pathlib import Path

from .. import config
from ..models import Job, Profile

log = logging.getLogger(__name__)


def split_name(full: str) -> tuple[str, str]:
    parts = (full or "").split()
    return (parts[0], " ".join(parts[1:])) if parts else ("", "")


def application_url(job: Job) -> str:
    u = job.url
    if job.ats == "lever" and not u.rstrip("/").endswith("/apply"):
        return u.rstrip("/") + "/apply"
    if job.ats == "ashby" and not u.rstrip("/").endswith("/application"):
        return u.rstrip("/") + "/application"
    return u


# (profile key, candidate CSS selectors) per ATS. First selector that exists on the page wins.
FIELD_MAP = {
    "greenhouse": {
        "first": ["#first_name", "input[name='first_name']"],
        "last": ["#last_name", "input[name='last_name']"],
        "email": ["#email", "input[name='email']"],
        "phone": ["#phone", "input[name='phone']"],
        "cover": ["#cover_letter_text", "textarea[name='cover_letter_text']"],
        "resume_file": ["input[type='file']#resume", "input[type='file'][name='resume']", "input[type='file']"],
    },
    "lever": {
        "name": ["input[name='name']"],
        "email": ["input[name='email']"],
        "phone": ["input[name='phone']"],
        "cover": ["textarea[name='comments']"],
        "resume_file": ["input[type='file'][name='resume']", "input[type='file']"],
    },
    "ashby": {
        "name": ["input[name='_systemfield_name']", "input[id*='name' i]"],
        "email": ["input[name='_systemfield_email']", "input[type='email']"],
        "phone": ["input[type='tel']"],
        "resume_file": ["input[type='file']"],
    },
}


def values_for(profile: Profile, cover_letter: str) -> dict[str, str]:
    first, last = split_name(profile.full_name)
    return {"first": first, "last": last, "name": profile.full_name, "email": profile.email,
            "phone": profile.phone, "cover": cover_letter}


def fill_page(page, ats: str, values: dict[str, str], resume: Path | None) -> list[str]:
    """Fill what we can. Returns the list of fields filled. Never submits."""
    filled = []
    for key, selectors in FIELD_MAP.get(ats, {}).items():
        for sel in selectors:
            loc = page.locator(sel)
            try:
                if loc.count() == 0:
                    continue
                if key == "resume_file":
                    if resume and resume.exists():
                        loc.first.set_input_files(str(resume))
                        filled.append(key)
                elif values.get(key):
                    loc.first.fill(values[key])
                    filled.append(key)
                break
            except Exception as e:
                log.warning("could not fill %s via %s: %s", key, sel, e)
    return filled


def open_and_fill(job: Job, profile: Profile, cover_letter: str, headless: bool = False) -> None:
    """Open the job in the persistent browser profile, fill it, then wait for the user to close it."""
    from playwright.sync_api import sync_playwright
    cfg = config.load_config().get("browser") or {}
    profile_dir = config.ROOT / cfg.get("profile_dir", "data/browser_profile")
    profile_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        ctx = pw.chromium.launch_persistent_context(str(profile_dir), headless=headless)
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.goto(application_url(job), wait_until="domcontentloaded")
        if job.ats in FIELD_MAP:
            page.wait_for_timeout(2000)
            filled = fill_page(page, job.ats, values_for(profile, cover_letter), config.RESUME_PATH)
            print(f"Filled: {', '.join(filled) or 'nothing (form not recognised)'}")
        else:
            print("Unsupported site: opened the page. Copy your cover letter from the dashboard.")
        print("REVIEW the form in the browser, then submit it yourself. "
              "Job Goblin never presses Submit. Close the browser window when done.")
        ctx.wait_for_event("close", timeout=0)
