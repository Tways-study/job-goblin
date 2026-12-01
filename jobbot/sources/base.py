"""Source interface + polite HTTP (delay, retry cap, UA, robots.txt)."""
from __future__ import annotations

import logging
import re
import time
import urllib.robotparser
from datetime import datetime, timezone
from html import unescape
from typing import Any
from urllib.parse import urlparse

import httpx

from .. import config
from ..models import JobIn

log = logging.getLogger(__name__)

_robots_cache: dict[str, urllib.robotparser.RobotFileParser | None] = {}


def html_to_text(html: str) -> str:
    text = re.sub(r"<(br|/p|/li|/h\d)\s*/?>", "\n", unescape(html or ""), flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", text)).strip()


def parse_dt(value: Any) -> datetime | None:
    """ISO string, epoch seconds or epoch milliseconds -> timezone-aware UTC datetime."""
    if value in (None, ""):
        return None
    try:
        if isinstance(value, (int, float)):
            v = value / 1000 if value > 1e11 else value
            return datetime.fromtimestamp(v, tz=timezone.utc)
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except (ValueError, OSError, OverflowError):
        return None


def robots_allowed(url: str, user_agent: str, client: httpx.Client | None = None) -> bool:
    """True if robots.txt allows fetching url. Unreachable robots.txt => allowed (standard)."""
    p = urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots_cache:
        rp = urllib.robotparser.RobotFileParser()
        try:
            r = httpx.get(f"{base}/robots.txt", timeout=10, headers={"User-Agent": user_agent},
                          follow_redirects=True)
            if r.status_code >= 400:
                rp = None
            else:
                rp.parse(r.text.splitlines())
        except httpx.HTTPError:
            rp = None
        _robots_cache[base] = rp
    rp = _robots_cache[base]
    return True if rp is None else rp.can_fetch(user_agent, url)


class Source:
    name = "base"
    respect_robots = False  # HTML scrapers set True

    def __init__(self, cfg: dict | None = None):
        self.cfg = cfg if cfg is not None else config.load_config()
        self.http_cfg = config.scraping_cfg()
        self._last = 0.0

    # --- polite HTTP -------------------------------------------------
    def _wait(self) -> None:
        gap = self.http_cfg["delay_seconds"] - (time.monotonic() - self._last)
        if gap > 0:
            time.sleep(gap)
        self._last = time.monotonic()

    def get(self, url: str, **kw) -> httpx.Response:
        ua = self.http_cfg["user_agent"]
        if self.respect_robots and not robots_allowed(url, ua):
            raise PermissionError(f"robots.txt disallows fetching {url}")
        headers = {"User-Agent": ua, "Accept": "application/json, text/html;q=0.9"}
        headers.update(kw.pop("headers", {}))
        last: Exception | None = None
        for attempt in range(1, int(self.http_cfg["max_retries"]) + 1):
            self._wait()
            try:
                r = httpx.get(url, headers=headers, timeout=self.http_cfg["timeout_seconds"],
                              follow_redirects=True, **kw)
                if r.status_code in (429, 500, 502, 503, 504):
                    raise httpx.HTTPStatusError(f"HTTP {r.status_code}", request=r.request, response=r)
                r.raise_for_status()
                return r
            except (httpx.HTTPError, httpx.TransportError) as e:
                last = e
                status = getattr(getattr(e, "response", None), "status_code", None)
                if status and 400 <= status < 500 and status != 429:
                    break  # client error: retrying will not help
                log.info("%s: attempt %d failed: %s", self.name, attempt, e)
                time.sleep(min(2 ** attempt, 10))
        raise RuntimeError(f"{self.name}: request failed after retries: {last}")

    # --- interface ---------------------------------------------------
    def fetch(self, limit: int | None = None) -> list[JobIn]:
        raise NotImplementedError


INTERN_RE = re.compile(r"\b(intern|internship|trainee|ojt)\b", re.I)
EXTRA_INTERN_TERMS = ["software internship", "OJT developer"]  # OJT = on-the-job training (common in PH)


def search_terms(cfg: dict) -> list[str]:
    """Search phrases for every source. With include_internships (default), each of your top roles
    also gets an "intern" variant, plus a couple of generic internship terms, interleaved with the
    plain roles so sources that only run the first few terms still cover both."""
    roles = list(cfg.get("target_roles") or ["software engineer"])
    if not cfg.get("include_internships", True):
        return roles
    base = [r for r in roles if not INTERN_RE.search(r)]
    interns = [r for r in roles if INTERN_RE.search(r)]
    have = {r.lower() for r in interns}
    for r in [*(f"{b} intern" for b in base[:3]), *EXTRA_INTERN_TERMS]:
        if r.lower() not in have:
            interns.append(r)
            have.add(r.lower())
    out: list[str] = []
    for i in range(max(len(base), len(interns))):
        out += [x for x in (base[i:i + 1] + interns[i:i + 1])]
    return out


def apply_limit(jobs: list[JobIn], limit: int | None, cfg: dict) -> list[JobIn]:
    """Cap results without letting full-time roles crowd out internships: with include_internships,
    up to half of the cap is reserved for internships (the rest fills from everything else)."""
    if not limit or len(jobs) <= limit:
        return jobs
    if not cfg.get("include_internships", True):
        return jobs[:limit]
    interns = [j for j in jobs if j.is_internship]
    others = [j for j in jobs if not j.is_internship]
    take_i = interns[:(limit + 1) // 2]
    take_o = others[:limit - len(take_i)]
    chosen = take_i + take_o
    if len(chosen) < limit:  # not enough of one kind: top up with the rest of the other
        chosen += [j for j in jobs if j not in chosen][:limit - len(chosen)]
    return chosen
