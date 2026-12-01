"""Claude: tailored cover letter + answers to common screening questions."""
from __future__ import annotations

import json

from .. import llm
from ..models import Job, Profile
from ..profile import profile_context

LETTER_SYSTEM = ("Write a concise, genuine cover letter (170-250 words) for the candidate and job. "
                 "Use only facts from the candidate profile; never invent experience. No placeholders, "
                 "no generic filler. Plain text, no subject line.")
QA_SYSTEM = ("Answer common job-application screening questions in the candidate's voice, using only "
             "facts in the profile. If a fact is unknown, say so briefly rather than inventing it.")
QA_SCHEMA = {"type": "object", "properties": {"answers": {"type": "array", "items": {
    "type": "object", "properties": {"question": {"type": "string"}, "answer": {"type": "string"}},
    "required": ["question", "answer"]}}}, "required": ["answers"]}
DEFAULT_QUESTIONS = ["Why are you interested in this role?",
                     "Why do you want to work at this company?",
                     "Describe a relevant project you built.",
                     "What are your salary expectations?",
                     "When can you start?"]


def _job_text(j: Job) -> str:
    return f"Title: {j.title}\nCompany: {j.company}\nLocation: {j.location}\n\n{j.description[:5000]}"


def cover_letter(job: Job, profile: Profile) -> str:
    return llm.call_text("cover_letter", LETTER_SYSTEM, _job_text(job),
                         cached_context=profile_context(profile), max_tokens=700)


def screening_answers(job: Job, profile: Profile, questions: list[str] | None = None) -> dict[str, str]:
    qs = questions or DEFAULT_QUESTIONS
    r = llm.call_json("answers", QA_SYSTEM, _job_text(job) + "\n\nQUESTIONS:\n" + "\n".join(qs),
                      QA_SCHEMA, cached_context=profile_context(profile), max_tokens=1500)
    return {a["question"]: a["answer"] for a in r.get("answers", [])}


def prepare(job: Job, profile: Profile) -> tuple[str, str]:
    return cover_letter(job, profile), json.dumps(screening_answers(job, profile))
