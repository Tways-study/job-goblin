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
PREFS_PATH = DATA_DIR / "preferences.json"
CONFIG_PATH = ROOT / "config.yaml"
DEFAULT_PROVIDER = "anthropic"
PROVIDERS: dict[str, dict[str, Any]] = {
    "anthropic": {"label": "Claude", "key_var": "ANTHROPIC_API_KEY", "key_prefix": "sk-ant-",
                  "default_model": "claude-sonnet-5-5", "model_prefix": "claude-", "base_url": None},
    "meta": {"label": "Meta", "key_var": "MODEL_API_KEY", "key_prefix": "LLM_",
             "default_model": "muse-spark-1.3", "model_prefix": "muse-",
             "base_url": "https://api.meta.ai"},  # no /v1: the Anthropic SDK appends it
    # Not Anthropic-compatible: llm.py talks to Gemini's REST API directly (httpx).
    "gemini": {"label": "Gemini", "key_var": "GEMINI_API_KEY", "key_prefix": "AIza",
               "default_model": "gemini-3.5-flash-lite", "model_prefix": "gemini-",
               "base_url": "https://generativelanguage.googleapis.com/v1beta"},
}

load_dotenv(ROOT / ".env")


class ConfigError(RuntimeError):
    """User-facing configuration problem (missing key/file)."""


@lru_cache(maxsize=1)
def load_config(path: str | None = None) -> dict[str, Any]:
    p = Path(path) if path else CONFIG_PATH
    if not p.exists():
        raise ConfigError(f"config.yaml not found at {p}")
    return yaml.safe_load(p.read_text()) or {}


def provider() -> str:
    name = os.getenv("JOB_GOBLIN_PROVIDER", "").strip().lower() or DEFAULT_PROVIDER
    if name not in PROVIDERS:
        raise ConfigError(f"JOB_GOBLIN_PROVIDER is {name!r}. Use one of: {', '.join(PROVIDERS)}.")
    return name


def provider_info() -> dict[str, Any]:
    return PROVIDERS[provider()]


def model_name() -> str:
    info = provider_info()
    model = os.getenv("JOB_GOBLIN_MODEL", "").strip()
    if not model:
        return info["default_model"]
    for other in PROVIDERS.values():
        if other is not info and model.startswith(other["model_prefix"]):
            raise ConfigError(f"JOB_GOBLIN_MODEL is {model}, a {other['label']} model, but the provider is "
                              f"{info['label']}. Change or remove JOB_GOBLIN_MODEL in .env.")
    return model


def has_key() -> bool:
    return bool(os.getenv(provider_info()["key_var"], "").strip())


def require_api_key() -> str:
    var = provider_info()["key_var"]
    key = os.getenv(var, "").strip()
    if not key:
        raise ConfigError(f"{var} is not set. Copy .env.example to .env and add your key.")
    return key


def scraping_cfg() -> dict[str, Any]:
    base = {"delay_seconds": 2.0, "max_retries": 3, "timeout_seconds": 20,
            "user_agent": "job-goblin/0.1 (personal job search tool)"}
    base.update(load_config().get("scraping") or {})
    return base
