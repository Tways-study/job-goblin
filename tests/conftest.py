import pytest


@pytest.fixture(autouse=True)
def clean_provider_env(monkeypatch):
    """The developer's real .env must not change test results."""
    for name in ("JOB_GOBLIN_PROVIDER", "JOB_GOBLIN_MODEL", "MODEL_API_KEY", "GEMINI_API_KEY"):
        monkeypatch.delenv(name, raising=False)
