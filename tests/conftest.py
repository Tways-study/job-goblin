import pytest


@pytest.fixture(autouse=True)
def clean_provider_env(monkeypatch):
    """The developer's real .env must not change test results."""
    for name in ("JOBBOT_PROVIDER", "JOBBOT_MODEL", "MODEL_API_KEY"):
        monkeypatch.delenv(name, raising=False)
