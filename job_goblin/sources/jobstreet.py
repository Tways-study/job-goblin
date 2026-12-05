"""JobStreet PH (SEEK platform). Plain HTTP is blocked (403), so this uses Playwright with the
persistent browser profile (log in once manually). Respects robots.txt (listing pages only)."""
from __future__ import annotations

import logging
import re
from urllib.parse import quote

from bs4 import BeautifulSoup

from .. import config
from ..models import JobIn
from .base import Source, apply_limit, parse_dt, robots_allowed, search_terms

log = logging.getLogger(__name__)
BASE = "https://ph.jobstreet.com"


def parse_jobstreet(html: str) -> list[JobIn]:
    soup = BeautifulSoup(html, "html.parser")
    out = []
    for card in soup.select('article[data-automation="normalJob"], article[data-card-type="JobCard"]'):
        t = card.select_one('[data-automation="jobTitle"]')
        if not t:
            continue
        href = t.get("href", "")
        comp = card.select_one('[data-automation="jobCompany"]')
        loc = card.select_one('[data-automation="jobLocation"]')
        desc = card.select_one('[data-automation="jobShortDescription"]')
        sal = card.select_one('[data-automation="jobSalary"]')
        date = card.select_one('[data-automation="jobListingDate"]')
        jid = card.get("data-job-id") or (re.search(r"/job/(\d+)", href) or [None, ""])[1]
        title = t.get_text(" ", strip=True)
        desc_txt = desc.get_text(" ", strip=True) if desc else ""
        if sal:
            desc_txt += f"\nSalary: {sal.get_text(' ', strip=True)}"
        _ = date  # relative text ("3d ago"); posted_at left unset
        out.append(JobIn(
            source="jobstreet", external_id=str(jid), title=title,
            company=comp.get_text(" ", strip=True) if comp else "",
            location=loc.get_text(" ", strip=True) if loc else "",
            remote="remote" in (title + (loc.get_text() if loc else "")).lower(),
            url=(BASE + href.split("?")[0]) if href.startswith("/") else href,
            description=desc_txt, region="ph"))
    return out


class JobStreetSource(Source):
    name = "jobstreet"
    respect_robots = True

    def fetch(self, limit: int | None = None) -> list[JobIn]:
        from playwright.sync_api import sync_playwright
        ua = self.http_cfg["user_agent"]
        profile = config.ROOT / (self.cfg.get("browser") or {}).get("profile_dir", "data/browser_profile")
        profile.mkdir(parents=True, exist_ok=True)
        jobs: list[JobIn] = []
        with sync_playwright() as pw:
            ctx = pw.chromium.launch_persistent_context(str(profile), headless=True)
            try:
                page = ctx.new_page()
                for term in search_terms(self.cfg)[:4]:
                    url = f"{BASE}/{quote(term.replace(' ', '-'))}-jobs"
                    if not robots_allowed(url, ua):
                        raise PermissionError(f"robots.txt disallows {url}")
                    self._wait()
                    resp = page.goto(url, wait_until="domcontentloaded", timeout=30000)
                    if resp is not None and resp.status in (403, 429):
                        raise RuntimeError(f"JobStreet blocked automated access (HTTP {resp.status}); "
                                           "run `job-goblin login jobstreet` once and retry")
                    try:
                        page.wait_for_selector('[data-automation="jobTitle"]', timeout=10000)
                    except Exception:
                        pass
                    jobs.extend(parse_jobstreet(page.content()))
            finally:
                ctx.close()
        if not jobs:
            raise RuntimeError("no job cards found (markup changed or access blocked)")
        return apply_limit(jobs, limit, self.cfg)
