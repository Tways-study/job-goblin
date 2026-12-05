"""Claude / Meta provider switch."""
from types import SimpleNamespace as NS

import pytest
from fastapi.testclient import TestClient

from jobbot import config, db, llm, server


@pytest.fixture
def meta(monkeypatch):
    monkeypatch.setenv("JOBBOT_PROVIDER", "meta")
    monkeypatch.setenv("MODEL_API_KEY", "LLM_1_secretsecretsecret")


@pytest.fixture
def api(monkeypatch, tmp_path):
    """Fake SDK client: records requests, returns whatever the test sets."""
    monkeypatch.setattr(db, "_engine", db.get_engine(tmp_path / "t.db"))
    state = NS(sent=[], stop_reason="tool_use",
               content=[NS(type="tool_use", input={"ok": True}), NS(type="text", text="hi")])

    def create(**kw):
        state.sent.append(kw)
        return NS(content=state.content, stop_reason=state.stop_reason,
                  usage=NS(input_tokens=10, output_tokens=5))

    monkeypatch.setattr(llm, "_client", NS(messages=NS(create=create)))
    return state


def test_default_provider_is_claude():
    assert config.provider() == "anthropic"
    assert config.model_name() == "claude-sonnet-5-5"


def test_meta_default_model(meta):
    assert config.model_name() == "muse-spark-1.3"


def test_unknown_provider(monkeypatch):
    monkeypatch.setenv("JOBBOT_PROVIDER", "openai")
    with pytest.raises(config.ConfigError, match="JOBBOT_PROVIDER"):
        config.provider()


def test_model_override_from_other_provider_is_refused(meta, monkeypatch):
    monkeypatch.setenv("JOBBOT_MODEL", "claude-sonnet-5-5")
    with pytest.raises(config.ConfigError, match="JOBBOT_MODEL"):
        config.model_name()


def test_missing_meta_key(meta, monkeypatch):
    monkeypatch.delenv("MODEL_API_KEY")
    with pytest.raises(config.ConfigError, match="MODEL_API_KEY"):
        config.require_api_key()


def test_meta_client_never_gets_anthropic_credentials(meta, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-must-not-leak")
    monkeypatch.setenv("ANTHROPIC_AUTH_TOKEN", "token-must-not-leak")
    monkeypatch.setattr(llm, "_client", None)
    client = llm.get_client()
    assert str(client.base_url).rstrip("/") == "https://api.meta.ai"
    headers = " ".join(client.auth_headers.values())
    assert "LLM_1_secretsecretsecret" in headers and "must-not-leak" not in headers


def test_meta_request_shape(meta, api):
    assert llm.call_json("score", "s", "u", {"type": "object"}, max_tokens=600) == {"ok": True}
    sent = api.sent[0]
    assert sent["tool_choice"] == {"type": "any"}
    assert sent["output_config"] == {"effort": "low"}
    assert sent["max_tokens"] == 600 + llm.META_REASONING_HEADROOM


def test_claude_request_has_no_meta_extras(api):
    llm.call_text("insights", "s", "u", max_tokens=700)
    sent = api.sent[0]
    assert "output_config" not in sent and sent["max_tokens"] == 700


@pytest.mark.parametrize("reason", ["max_tokens", "refusal"])
def test_incomplete_response_raises(api, reason):
    api.stop_reason = reason
    with pytest.raises(RuntimeError, match=reason):
        llm.call_text("insights", "s", "u")


def test_meta_cost(meta):
    assert llm.compute_cost(1_000_000, 1_000_000, 1_000_000, 0) == pytest.approx(1.25 + 4.25 + 0.15)
    assert llm.compute_cost(0, 0, 0, 1_000_000) == pytest.approx(1.25)


def test_meta_contributor_cost(meta, monkeypatch):
    monkeypatch.setenv("JOBBOT_MODEL", "muse-spark-1.3-contributor")
    assert llm.compute_cost(1_000_000, 1_000_000, 0, 0) == pytest.approx(0.30)


@pytest.mark.parametrize("key,var,prov", [
    ("LLM_123_abcdefghijklmnop", "MODEL_API_KEY", "meta"),
    ("sk-ant-abcdefghijklmnop", "ANTHROPIC_API_KEY", "anthropic"),
])
def test_save_key_switches_provider(monkeypatch, tmp_path, key, var, prov):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    for name in ("ANTHROPIC_API_KEY", "MODEL_API_KEY", "JOBBOT_PROVIDER"):
        monkeypatch.setenv(name, "")  # registered so the endpoint's writes are undone
    env = tmp_path / ".env"
    env.write_text("ADZUNA_APP_ID=keep\nJOBBOT_PROVIDER=old\n")
    r = TestClient(server.app).put("/api/settings/key", json={"key": key})
    assert r.status_code == 200
    assert env.read_text().splitlines() == ["ADZUNA_APP_ID=keep", f"{var}={key}", f"JOBBOT_PROVIDER={prov}"]
    assert env.stat().st_mode & 0o777 == 0o600
    assert config.provider() == prov and config.require_api_key() == key


@pytest.mark.parametrize("key", ["nonsense-key-that-is-long", "LLM_1", "LLM_123_abc\nJOBBOT_PROVIDER=x"])
def test_save_key_rejects_bad_keys(monkeypatch, tmp_path, key):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    r = TestClient(server.app).put("/api/settings/key", json={"key": key})
    assert r.status_code == 422 and not (tmp_path / ".env").exists()


def test_status_survives_mismatched_model(meta, monkeypatch, tmp_path):
    monkeypatch.setattr(db, "_engine", db.get_engine(tmp_path / "t.db"))
    monkeypatch.setenv("JOBBOT_MODEL", "claude-sonnet-5-5")
    r = TestClient(server.app).get("/api/status")
    assert r.status_code == 200 and r.json()["provider_label"] == "Meta"
