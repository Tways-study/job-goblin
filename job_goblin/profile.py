"""Resume PDF -> AI model -> cached data/profile.json."""
from __future__ import annotations

import json

from . import config, llm
from .models import Profile

SYSTEM = ("You extract structured candidate data from a resume. Be faithful to the text; "
          "never invent facts. Skills should be concise canonical names (e.g. 'Python', 'React').")

SCHEMA = {
    "type": "object",
    "properties": {
        "full_name": {"type": "string"}, "email": {"type": "string"}, "phone": {"type": "string"},
        "location": {"type": "string"}, "links": {"type": "array", "items": {"type": "string"}},
        "headline": {"type": "string"},
        "skills": {"type": "array", "items": {"type": "string"}},
        "experience_summary": {"type": "string"},
        "years_experience": {"type": "number"},
        "education": {"type": "array", "items": {"type": "string"}},
        "target_roles": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["skills", "experience_summary"],
}


def read_resume_text(path=None) -> str:
    from pypdf import PdfReader
    p = path or config.RESUME_PATH
    if not p.exists():
        raise config.ConfigError(
            f"Resume not found at {p}. Put your resume PDF there (data/resume.pdf) and retry.")
    text = "\n".join((pg.extract_text() or "") for pg in PdfReader(str(p)).pages).strip()
    if not text:
        raise config.ConfigError(f"No text could be extracted from {p} (is it a scanned image?).")
    return text


def build_profile(force: bool = False) -> Profile:
    if config.PROFILE_PATH.exists() and not force:
        return Profile(**json.loads(config.PROFILE_PATH.read_text()))
    text = read_resume_text()
    data = llm.call_json("profile", SYSTEM, f"Resume text:\n\n{text}", SCHEMA)
    prof = Profile(**{k: v for k, v in data.items() if k in Profile.model_fields}, resume_text=text)
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    config.PROFILE_PATH.write_text(prof.model_dump_json(indent=2))
    return prof


def load_profile() -> Profile:
    """Cached profile, building it if needed (requires resume + API key)."""
    return build_profile(force=False)


def profile_context(p: Profile) -> str:
    """Stable text block used as the cached prompt prefix."""
    return ("CANDIDATE PROFILE (from resume)\n"
            f"Headline: {p.headline}\nYears experience: {p.years_experience}\n"
            f"Skills: {', '.join(p.skills)}\nEducation: {'; '.join(p.education)}\n"
            f"Summary: {p.experience_summary}\nTarget roles: {', '.join(p.target_roles)}")
