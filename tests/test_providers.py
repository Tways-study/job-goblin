"""Claude / Meta provider switch."""
from types import SimpleNamespace as NS

import pytest
from fastapi.testclient import TestClient

from job_goblin import config, db, llm, server


@pytest.fixture
def meta(monkeypatch):
    monkeypatch.setenv("JOB_GOBLIN_PROVIDER", "meta")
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
    monkeypatch.setenv("JOB_GOBLIN_PROVIDER", "openai")
    with pytest.raises(config.ConfigError, match="JOB_GOBLIN_PROVIDER"):
        config.provider()


def test_model_override_from_other_provider_is_refused(meta, monkeypatch):
    monkeypatch.setenv("JOB_GOBLIN_MODEL", "claude-sonnet-5-5")
    with pytest.raises(config.ConfigError, match="JOB_GOBLIN_MODEL"):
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
    """Meta only supports tool_choice "auto" (live API), so JSON comes from structured output."""
    api.stop_reason, api.content = "end_turn", [NS(type="redacted_thinking"), NS(type="text", text='{"ok": true}')]
    schema = {"type": "object"}
    assert llm.call_json("score", "s", "u", schema, max_tokens=600) == {"ok": True}
    sent = api.sent[0]
    assert "tool_choice" not in sent and "tools" not in sent
    assert sent["output_config"]["effort"] == "low"
    assert sent["output_config"]["format"]["type"] == "json_schema"
    assert sent["max_tokens"] == 600 + llm.META_REASONING_HEADROOM


@pytest.mark.parametrize("text", ["", "not json", "[1]"])
def test_meta_unusable_json_raises(meta, api, text):
    api.stop_reason, api.content = "end_turn", [NS(type="text", text=text)]
    with pytest.raises(RuntimeError, match="structured result"):
        llm.call_json("score", "s", "u", {"type": "object"})


def test_meta_reply_missing_required_fields_raises(meta, api):
    """Garbled keys must not pass as success (scoring would silently save 0)."""
    api.stop_reason, api.content = "end_turn", [NS(type="text", text='{"full_nameBase": "x"}')]
    with pytest.raises(RuntimeError, match="structured result"):
        llm.call_json("profile", "s", "u", {"type": "object", "required": ["full_name"]})


def test_meta_schema_is_strict(meta, api):
    """Loose schemas let Meta drop fields or invent keys (seen live on resume extraction)."""
    api.stop_reason, api.content = "end_turn", [NS(type="text", text='{"name": "x"}')]
    item = {"type": "object", "properties": {"q": {"type": "string"}}}
    schema = {"type": "object", "properties": {"name": {"type": "string"},
                                               "items": {"type": "array", "items": item}},
              "required": ["name"]}
    llm.call_json("answers", "s", "u", schema)
    sent = api.sent[0]["output_config"]["format"]["schema"]
    assert sent["required"] == ["name", "items"] and sent["additionalProperties"] is False
    inner = sent["properties"]["items"]["items"]
    assert inner["required"] == ["q"] and inner["additionalProperties"] is False
    assert schema["required"] == ["name"] and "additionalProperties" not in item  # caller's copy untouched


def test_claude_json_uses_forced_tool(api):
    assert llm.call_json("score", "s", "u", {"type": "object"}) == {"ok": True}
    assert api.sent[0]["tool_choice"] == {"type": "any"} and "output_config" not in api.sent[0]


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
    monkeypatch.setenv("JOB_GOBLIN_MODEL", "muse-spark-1.3-contributor")
    assert llm.compute_cost(1_000_000, 1_000_000, 0, 0) == pytest.approx(0.30)


@pytest.mark.parametrize("key,var,prov", [
    ("LLM_123_abcdefghijklmnop", "MODEL_API_KEY", "meta"),
    ("sk-ant-abcdefghijklmnop", "ANTHROPIC_API_KEY", "anthropic"),
    ("AIzaSyabcdefghijklmnopqrstuvwxyz", "GEMINI_API_KEY", "gemini"),
])
def test_save_key_switches_provider(monkeypatch, tmp_path, key, var, prov):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    for name in ("ANTHROPIC_API_KEY", "MODEL_API_KEY", "GEMINI_API_KEY", "JOB_GOBLIN_PROVIDER"):
        monkeypatch.setenv(name, "")  # registered so the endpoint's writes are undone
    env = tmp_path / ".env"
    env.write_text("OTHER_SETTING=keep\nJOB_GOBLIN_PROVIDER=old\n")
    r = TestClient(server.app).put("/api/settings/key", json={"key": key})
    assert r.status_code == 200
    assert env.read_text().splitlines() == ["OTHER_SETTING=keep", f"{var}={key}", f"JOB_GOBLIN_PROVIDER={prov}"]
    assert env.stat().st_mode & 0o777 == 0o600
    assert config.provider() == prov and config.require_api_key() == key


@pytest.mark.parametrize("key", ["nonsense-key-that-is-long", "LLM_1", "LLM_123_abc\nJOB_GOBLIN_PROVIDER=x"])
def test_save_key_rejects_bad_keys(monkeypatch, tmp_path, key):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    r = TestClient(server.app).put("/api/settings/key", json={"key": key})
    assert r.status_code == 422 and not (tmp_path / ".env").exists()


def test_status_survives_mismatched_model(meta, monkeypatch, tmp_path):
    monkeypatch.setattr(db, "_engine", db.get_engine(tmp_path / "t.db"))
    monkeypatch.setenv("JOB_GOBLIN_MODEL", "claude-sonnet-5-5")
    r = TestClient(server.app).get("/api/status")
    assert r.status_code == 200 and r.json()["provider_label"] == "Meta"


# ---------------------------------------------------------------- Gemini

@pytest.fixture
def gemini(monkeypatch, tmp_path):
    monkeypatch.setattr(db, "_engine", db.get_engine(tmp_path / "t.db"))
    monkeypatch.setenv("JOB_GOBLIN_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "AIzaSy" + "x" * 33)
    state = NS(sent=[], reply={"candidates": [{"finishReason": "STOP", "content": {"parts": [
        {"text": "thinking...", "thought": True}, {"text": '{"score": 7}'}]}}],
        "usageMetadata": {"promptTokenCount": 100, "cachedContentTokenCount": 40,
                          "candidatesTokenCount": 5, "thoughtsTokenCount": 20}})

    def post(path, payload):
        state.sent.append((path, payload))
        return state.reply

    monkeypatch.setattr(llm, "_gemini_post", post)
    return state


def test_gemini_default_model(gemini):
    assert config.model_name() == "gemini-3.5-flash-lite"


def test_gemini_rejects_claude_model(gemini, monkeypatch):
    monkeypatch.setenv("JOB_GOBLIN_MODEL", "claude-sonnet-5-5")
    with pytest.raises(config.ConfigError, match="JOB_GOBLIN_MODEL"):
        config.model_name()


def test_gemini_call_json(gemini):
    schema = {"type": "object", "properties": {"score": {"type": "integer"}}, "required": ["score"]}
    assert llm.call_json("t", "sys", "user", schema, cached_context="profile") == {"score": 7}
    path, body = gemini.sent[0]
    assert path == "models/gemini-3.5-flash-lite:generateContent"
    assert [p["text"] for p in body["systemInstruction"]["parts"]] == ["sys", "profile"]
    assert body["generationConfig"]["responseJsonSchema"] == schema
    assert body["generationConfig"]["responseMimeType"] == "application/json"


def test_gemini_usage_logged_free(gemini):
    from sqlmodel import select
    from job_goblin.models import UsageLog
    llm.call_text("t", "sys", "user")
    with db.session() as s:
        row = s.exec(select(UsageLog)).one()
    assert (row.input_tokens, row.output_tokens, row.cache_read_tokens) == (60, 25, 40)
    assert row.cost_usd == 0


def test_gemini_text_skips_thinking_parts(gemini):
    gemini.reply["candidates"][0]["content"]["parts"][1]["text"] = "hello"
    assert llm.call_text("t", "sys", "user") == "hello"
    assert "responseJsonSchema" not in gemini.sent[0][1]["generationConfig"]


def test_gemini_json_missing_field_raises(gemini):
    schema = {"type": "object", "properties": {"nope": {"type": "string"}}, "required": ["nope"]}
    with pytest.raises(RuntimeError, match="structured"):
        llm.call_json("t", "sys", "user", schema)


@pytest.mark.parametrize("reason", ["MAX_TOKENS", "SAFETY"])
def test_gemini_unfinished_raises(gemini, reason):
    gemini.reply["candidates"][0]["finishReason"] = reason
    with pytest.raises(RuntimeError, match=reason):
        llm.call_text("t", "sys", "user")


def test_gemini_rate_limit_message(gemini, monkeypatch):
    import httpx
    monkeypatch.undo()
    monkeypatch.setenv("GEMINI_API_KEY", "AIzaSy" + "x" * 33)
    monkeypatch.setenv("JOB_GOBLIN_PROVIDER", "gemini")
    monkeypatch.setattr(httpx, "post", lambda *a, **k: httpx.Response(429, json={"error": {"message": "quota"}}))
    with pytest.raises(RuntimeError, match="rate limit"):
        llm._gemini_post("models/x:generateContent", {})
