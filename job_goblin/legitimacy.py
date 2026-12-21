"""Deterministic legitimacy checks for scraped jobs: a Source trust tier plus per-job Red flags.

Pure functions, no network and no AI. `assess` works on anything with the JobIn/Job fields.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import asdict, dataclass, field
from typing import Literal
from urllib.parse import urlparse

from .models import is_internship_title

SOURCE_TIERS: dict[str, str] = {
    # company-owned boards and official programs
    "greenhouse": "verified", "lever": "verified", "ashby": "verified",
    "workable": "verified", "smartrecruiters": "verified",
    # moderated boards
    "kalibrr": "listed", "jobstreet": "listed", "indeed": "listed",
    "glassdoor": "listed", "remoteok": "listed",
}

KNOWN_HOSTS = {"greenhouse.io", "lever.co", "ashbyhq.com", "workable.com", "smartrecruiters.com",
               "kalibrr.com", "jobstreet.com", "indeed.com", "glassdoor.com", "remoteok.com"}
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "cutt.ly", "linktr.ee", "rb.gy", "is.gd"}
FREE_MAIL = {"gmail.com", "yahoo.com", "ymail.com", "outlook.com", "hotmail.com", "live.com",
             "icloud.com", "aol.com", "proton.me", "protonmail.com"}
GENERIC_COMPANIES = {"", "confidential", "confidential company", "hiring company", "undisclosed",
                     "anonymous", "n/a", "na", "none", "company"}
COMPANY_STOPWORDS = {"corp", "corporation", "inc", "company", "group", "philippines", "limited",
                     "ltd", "solutions", "services", "technologies", "holdings", "international"}

DEFAULTS = {"intern_max_monthly_php": 30000, "usd_to_php": 58,
            "thin_description_chars": 150, "repost_min_companies": 3}

_MAX_TEXT = 30000
ATS_HOSTS = {"greenhouse.io", "lever.co", "ashbyhq.com", "workable.com", "smartrecruiters.com"}  # company-owned boards
TEASER_SOURCES = {"jobstreet"}   # these only give a card teaser, so a short text says nothing about the posting
MIN_FINGERPRINT_CHARS = 80       # shorter texts are never compared for reposts

# A sentence that denies or covers a fee is not a request for one.
_DENIES = re.compile(r"\b(?:never|do(?:es)? not|don'?t|doesn'?t|won'?t|will not|not required|no need|"
                     r"we cover|we shoulder|shoulders?|covered by|free of|zero|without)\b|"
                     r"\bno\s+(?:\w+\s+){0,2}?(?:fees?|deposits?|payments?|charges?)\b", re.I)
_FEEWORD = (r"(?:registration|training|processing|application|placement|administrative|admin|uniform|medical|"
            r"reservation|slot|membership|onboarding|enrol+ment|kit|bond|insurance|starter kit)")
_AMOUNT = r"(?:₱|php\.?|p)\s?\d[\d,]*"
_FEE = re.compile(
    rf"\b{_FEEWORD}\s+fees?\b[^.\n]{{0,25}}?(?:is|are)\s+(?:required|needed|mandatory|applicable)|"
    rf"\b{_FEEWORD}\s+fees?\s+(?:applies|apply|payable)\b|"
    rf"\bfees?\s*(?:of|:|-|=)?\s*{_AMOUNT}|\bfees?\s*[:=-]\s*\d[\d,]*\s*(?:pesos|php)|"
    rf"\b(?:pay|settle|remit)\s+(?:a|an|the|your)?\s*(?:\w+\s+){{0,2}}?{_FEEWORD}\s+fees?\b|"
    rf"\bpay\s+(?:a|an|the)\s+fee\b|\bpay\s+{_AMOUNT}\s+(?:for|to)\b|"
    rf"\b(?:send|remit|transfer)\s+(?:\w+\s+){{0,2}}?{_AMOUNT}|"
    rf"\b\d[\d,]*\s*pesos\b[^.\n]{{0,40}}\b(?:gcash|maya|palawan|cebuana)\b|"
    rf"\b(?:gcash|maya|palawan|cebuana)\b[^.\n]{{0,40}}\b\d[\d,]*\s*pesos\b|"
    rf"\b(?:security|refundable|reservation|booking|cash)\s+(?:deposit|bond)\b|"
    rf"\bdeposits?\s+of\s+(?:{_AMOUNT}|\d[\d,]*)", re.I)
_APPS = r"(?:whatsapp|telegram|viber|messenger|wechat)"
_MESSAGING = re.compile(
    rf"\b(?:message|contact|text|dm|reach|chat|apply|inquire)\b[^.\n]{{0,40}}?\b(?:on|via|through|thru|at)\s+"
    rf"(?:our\s+|the\s+|us\s+(?:on\s+)?)?{_APPS}\b|\b{_APPS}\b[^.\n]{{0,20}}?(?:\+?63|09)\d|"
    r"\b(?:wa|t|m)\.me/", re.I)
_LATE = re.compile(r"\b(?:upon hiring|once hired|after (?:hiring|you are hired|the offer)|on your first day|"
                   r"for payroll|during onboarding)\b", re.I)
_SENSITIVE = re.compile(r"\b(?:send|submit|attach|upload|provide|email|share)\b[^.\n]{0,80}?"
                        r"\b(?:bank account|atm (?:card|pin)|pin code|otp|one[- ]time (?:pin|password)|"
                        r"selfie (?:with|holding)\b[^.\n]{0,15}\bid)\b", re.I)
_ID_COPY = re.compile(r"\b(?:send|submit|attach|upload|provide|email|share)\b[^.\n]{0,80}?"
                      r"\b(?:government id|valid id|passport|sss|umid|tin number|tin)\b", re.I)
_EMAIL = re.compile(r"(?<![\w.+-])[\w.+-]{1,64}@([\w-]{1,63}(?:\.[\w-]{1,63}){1,8})")
_SENTENCE = re.compile(r"[^.\n!?]+[.\n!?]?")


@dataclass
class Flag:
    code: str
    severity: Literal["hard", "soft"]
    reason: str


@dataclass
class Assessment:
    tier: str
    flags: list[Flag] = field(default_factory=list)


def description_fingerprint(text: str) -> str:
    norm = re.sub(r"\s+", " ", (text or "").lower()).strip()[:2000]
    return hashlib.sha1(norm.encode("utf-8", "ignore")).hexdigest()


def _sentences(text: str) -> list[str]:
    return [m.group(0) for m in _SENTENCE.finditer(text)]


def _company_tokens(company: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", company.lower()) if len(t) >= 4 and t not in COMPANY_STOPWORDS]


def _host(url: str) -> str:
    try:
        return (urlparse(url or "").hostname or "").lower()
    except ValueError:
        return ""


def _on(host: str, domains: set[str]) -> bool:
    return any(host == d or host.endswith("." + d) for d in domains)


def _monthly_php(job, c: dict) -> float | None:
    """Highest quoted pay as PHP per month, or None when currency or period is unknown."""
    amount = max(float(getattr(job, "salary_min", 0) or 0), float(getattr(job, "salary_max", 0) or 0))
    if amount <= 0:
        return None
    period = getattr(job, "salary_period", "") or ""
    if period == "monthly":
        per_month = amount
    elif period == "yearly":
        per_month = amount / 12
    else:
        return None
    cur = (getattr(job, "currency", "") or "").upper()
    if cur in ("PHP", "₱"):
        return per_month
    if cur == "USD":
        return per_month * float(c["usd_to_php"])
    return None


def assess(job, cfg: dict, repost_count: int = 0) -> Assessment:
    c = {**DEFAULTS, **((cfg or {}).get("legitimacy") or {})}
    source = str(getattr(job, "source", "") or "").lower()
    company = str(getattr(job, "company", "") or "").strip()
    title = str(getattr(job, "title", "") or "")
    url = str(getattr(job, "url", "") or "")
    desc = str(getattr(job, "description", "") or "")[:_MAX_TEXT]
    tier = SOURCE_TIERS.get(source, "unverified")
    flags: list[Flag] = []

    def add(code: str, sev: str, reason: str) -> None:
        flags.append(Flag(code, sev, reason))  # type: ignore[arg-type]

    host = _host(url)
    emails = [m.group(1).lower() for m in _EMAIL.finditer(desc)]
    tokens = _company_tokens(company)
    own_mail = any(t in d for d in emails if d not in FREE_MAIL for t in tokens)
    own_board = _on(host, ATS_HOSTS)
    trusted_link = _on(host, KNOWN_HOSTS)

    sentences = _sentences(desc)
    if any(_FEE.search(x) for x in sentences if not _DENIES.search(x)):
        add("fee_request", "hard", "The text asks the applicant to pay a fee or deposit.")
    if _MESSAGING.search(desc) and not own_board and not own_mail:
        add("messaging_only", "hard", "Contact is through a messaging app, with no company board or company email.")
    early = [x for x in sentences if not _LATE.search(x)]
    if any(_SENSITIVE.search(x) for x in early):
        add("sensitive_docs", "hard", "Asks for bank details, a PIN or a selfie with ID before any interview.")
    elif any(_ID_COPY.search(x) for x in early):
        add("id_request", "soft", "Asks for a copy of an ID or government numbers up front.")
    if _on(host, SHORTENERS):
        add("shortener_link", "hard", "The apply link is a URL shortener or link-in-bio page.")

    if any(d in FREE_MAIL for d in emails):
        add("free_mail", "soft", "The contact address is on a free-mail domain.")
    if company.lower() in GENERIC_COMPANIES:
        add("no_company", "soft", "No real company name is given.")
    if is_internship_title(title):
        php = _monthly_php(job, c)
        if php is not None and php > float(c["intern_max_monthly_php"]):
            add("pay_implausible", "soft", "The pay is far above what interns normally earn.")
    if host and not trusted_link and not _on(host, SHORTENERS):
        if not any(t in host for t in tokens):
            add("domain_mismatch", "soft", "The apply link's domain does not match the company.")
    if url.lower().startswith("http://"):
        add("insecure_link", "soft", "The apply link is not HTTPS.")
    if source not in TEASER_SOURCES and len(desc.strip()) < int(c["thin_description_chars"]):
        add("thin_description", "soft", "The description is very short.")
    if repost_count >= int(c["repost_min_companies"]):
        add("repost_spam", "soft", "The same text is posted under several companies.")
    return Assessment(tier, flags)


def repost_counts(jobs) -> dict[str, int]:
    """Distinct companies per description fingerprint, to spot one text posted under many names."""
    seen: dict[str, set[str]] = {}
    for j in jobs:
        text = str(getattr(j, "description", "") or "")
        if len(text.strip()) < MIN_FINGERPRINT_CHARS:
            continue
        fp = description_fingerprint(text)
        seen.setdefault(fp, set()).add(str(getattr(j, "company", "") or "").strip().lower())
    return {fp: len(c) for fp, c in seen.items()}


def flags_json(a: Assessment) -> str:
    return json.dumps([asdict(f) for f in a.flags])
