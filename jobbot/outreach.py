"""Cold outreach: the model drafts a call script, voicemail, email, LinkedIn note and follow-up.

The user finds the person and does the calling/sending. Nothing here dials, emails or scrapes
anything about individuals; contact details are typed in by the user.
"""
from __future__ import annotations

from datetime import date, timedelta

from . import llm
from .models import Job, Outreach, Profile
from .profile import profile_context

SYSTEM = (
    "You help a student or early-career candidate prepare cold outreach to a recruiter, hiring "
    "manager or engineer. Write in the candidate's own voice, first person, warm and direct, never "
    "pushy. Use ONLY facts from the candidate profile and the job text; never invent experience, "
    "projects, or claims about the company. Ask for advice, a short chat, or the right person to "
    "talk to, not for a job outright. Keep everything short enough to say or read in under a minute. "
    "No placeholders in square brackets except [your phone number] in the voicemail."
)
SCHEMA = {
    "type": "object",
    "properties": {
        "call_script": {"type": "string", "description": "Spoken script: 15-second opener, the ask, how to answer 'send me an email', a clean close. Short labelled lines."},
        "voicemail": {"type": "string", "description": "Under 30 seconds spoken; name, reason, number repeated."},
        "email_subject": {"type": "string"},
        "email_body": {"type": "string", "description": "90-140 words, plain text."},
        "linkedin_note": {"type": "string", "description": "Connection note, 280 characters max."},
        "follow_up_text": {"type": "string", "description": "A short follow-up to send 3-7 days later."},
    },
    "required": ["call_script", "voicemail", "email_subject", "email_body", "linkedin_note", "follow_up_text"],
}
LIMITS = {"call_script": 2500, "voicemail": 900, "email_subject": 150, "email_body": 2500,
          "linkedin_note": 300, "follow_up_text": 1200}


def build_prompt(o: Outreach, job: Job | None) -> str:
    who = o.contact_name.strip() or "the hiring team"
    parts = [f"Company: {o.company}", f"Person: {who}" + (f" ({o.contact_role})" if o.contact_role else ""),
             f"Main channel: {o.channel}"]
    if job:
        parts += [f"Role I'm interested in: {job.title}", f"Location: {job.location}",
                  f"Internship: {job.is_internship}", "", "Job text:", (job.description or "")[:3500]]
    else:
        parts.append("No specific posting: I'm introducing myself and asking about internship or entry-level openings.")
    return "\n".join(parts)


def generate_pack(o: Outreach, job: Job | None, profile: Profile) -> dict[str, str]:
    r = llm.call_json("outreach", SYSTEM, build_prompt(o, job), SCHEMA,
                      cached_context=profile_context(profile), max_tokens=1800)
    return {k: str(r.get(k, ""))[:n] for k, n in LIMITS.items()}


def is_due(o: Outreach, today: date | None = None) -> bool:
    """A follow-up is due when the person was contacted, has not replied, and the date has come."""
    if o.status != "contacted" or not o.follow_up_on:
        return False
    try:
        return date.fromisoformat(o.follow_up_on) <= (today or date.today())
    except ValueError:
        return False


def follow_up_date(days: int, today: date | None = None) -> str:
    return ((today or date.today()) + timedelta(days=max(1, min(30, days)))).isoformat()
