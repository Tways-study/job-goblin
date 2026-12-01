"""Load config.yaml + .env. Paths are relative to the project root."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "jobs.db"
RESUME_PATH = DATA_DIR / "resume.pdf"
PROFILE_PATH = DATA_DIR / "profile.json"
CONFIG_PATH = ROOT / "config.yaml"
DEFAULT_MODEL = "claude-sonnet-5-5"

load_dotenv(ROOT / ".env")


class ConfigError(RuntimeError):
    """User-facing configuration problem (missing key/file)."""


@lru_cache(maxsize=1)
def load_config(path: str | None = None) -> dict[str, Any]:
    p = Path(path) if path else CONFIG_PATH
    if not p.exists():
        raise ConfigError(f"config.yaml not found at {p}")
    return yaml.safe_load(p.read_text()) or {}


def model_name() -> str:
    return os.getenv("JOBBOT_MODEL", DEFAULT_MODEL)


def require_anthropic_key() -> str:
    key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not key:
        raise ConfigError(
            "ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key."
        )
    return key


def scraping_cfg() -> dict[str, Any]:
    base = {"delay_seconds": 2.0, "max_retries": 3, "timeout_seconds": 20,
            "user_agent": "jobbot/0.1 (personal job search tool)"}
    base.update(load_config().get("scraping") or {})
    return base
