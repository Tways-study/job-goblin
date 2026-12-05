from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine

from job_goblin import db, llm, outreach, server
from job_goblin.models import Job, Outreach, Profile


@pytest.fixture()
def client(tmp_path, monkeypatch):
    eng = create_engine(f"sqlite:///{tmp_path/'t.db'}")
    SQLModel.metadata.create_all(eng)
    monkeypatch.setattr(db, "_engine", eng)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)  # MODEL_API_KEY: see conftest.py
    monkeypatch.setattr(server, "try_profile", lambda: Profile(full_name="A", skills=["python"]))
    with db.session() as s:
        s.add(Job(hash="h1", source="x", title="Backend Intern", company="Acme", url="https://a.example",
                  description="Python APIs", is_internship=True))
        s.commit()
    return TestClient(server.app)


def mk(**kw):
    base = dict(company="Acme", status="contacted", follow_up_on="")
    base.update(kw)
    return Outreach(**base)


def test_is_due_only_when_contacted_and_date_reached():
    today = date(2026, 12, 10)
    assert outreach.is_due(mk(follow_up_on="2026-12-10"), today)
    assert outreach.is_due(mk(follow_up_on="2026-12-01"), today)
    assert not outreach.is_due(mk(follow_up_on="2026-12-11"), today)
    assert not outreach.is_due(mk(status="replied", follow_up_on="2026-12-01"), today)
    assert not outreach.is_due(mk(status="planned", follow_up_on="2026-12-01"), today)
    assert not outreach.is_due(mk(follow_up_on=""), today)
    assert not outreach.is_due(mk(follow_up_on="garbage"), today)


def test_follow_up_date_is_clamped():
    t = date(2026, 12, 1)
    assert outreach.follow_up_date(5, t) == "2026-12-06"
    assert outreach.follow_up_date(0, t) == "2026-12-02"
    assert outreach.follow_up_date(999, t) == (t + timedelta(days=30)).isoformat()


def test_generate_pack_uses_job_and_truncates(monkeypatch):
    seen = {}

    def fake(purpose, system, user, schema, **kw):
        seen.update(purpose=purpose, user=user, ctx=kw.get("cached_context"))
        return {"call_script": "x" * 9000, "voicemail": "v", "email_subject": "s", "email_body": "b",
                "linkedin_note": "n" * 900, "follow_up_text": "f"}
    monkeypatch.setattr(llm, "call_json", fake)
    o = Outreach(company="Acme", contact_name="Sam", contact_role="Recruiter")
    job = Job(hash="h", source="x", title="Backend Intern", company="Acme", url="u", description="Python APIs")
    pack = outreach.generate_pack(o, job, Profile(skills=["python"]))
    assert seen["purpose"] == "outreach" and "Backend Intern" in seen["user"] and "Sam" in seen["user"]
    assert len(pack["call_script"]) == outreach.LIMITS["call_script"]
    assert len(pack["linkedin_note"]) == 300


def test_create_validates_and_links_job(client):
    assert client.post("/api/outreach", json={"company": "  "}).status_code == 422
    assert client.post("/api/outreach", json={"company": "Acme", "channel": "fax"}).status_code == 422
    assert client.post("/api/outreach", json={"company": "Acme", "contact_email": "nope"}).status_code == 422
    assert client.post("/api/outreach", json={"company": "Acme", "job_id": 999}).status_code == 404
    r = client.post("/api/outreach", json={"company": "Acme", "job_id": 1, "contact_name": "Sam"})
    assert r.status_code == 200 and r.json()["job_title"] == "Backend Intern" and r.json()["status"] == "planned"


def test_log_attempt_sets_status_followup_and_notes(client):
    oid = client.post("/api/outreach", json={"company": "Acme"}).json()["id"]
    r = client.post(f"/api/outreach/{oid}/log", json={"kind": "call", "days": 3}).json()
    assert r["status"] == "contacted" and r["attempts"] == 1
    assert r["follow_up_on"] == (date.today() + timedelta(days=3)).isoformat()
    assert "call (attempt 1)" in r["notes"]
    assert client.post(f"/api/outreach/{oid}/log", json={"kind": "pigeon"}).status_code == 422
    client.patch(f"/api/outreach/{oid}", json={"follow_up_on": "2020-01-01"})
    row = client.get("/api/outreach").json()[0]
    assert row["due"] is True
    assert client.get("/api/status").json()["outreach"]["due"] == 1


def test_patch_rules_and_delete(client):
    oid = client.post("/api/outreach", json={"company": "Acme"}).json()["id"]
    assert client.patch(f"/api/outreach/{oid}", json={"status": "bogus"}).status_code == 422
    assert client.patch(f"/api/outreach/{oid}", json={"follow_up_on": "31/12/2026"}).status_code == 422
    assert client.patch(f"/api/outreach/{oid}", json={"company": " "}).status_code == 422
    assert client.patch(f"/api/outreach/{oid}", json={"status": "replied", "notes": "n" * 9000}).json()["status"] == "replied"
    assert len(client.get("/api/outreach").json()[0]["notes"]) == 6000
    assert client.delete(f"/api/outreach/{oid}").status_code == 200
    assert client.get("/api/outreach").json() == []


def test_generate_needs_key(client):
    oid = client.post("/api/outreach", json={"company": "Acme"}).json()["id"]
    r = client.post(f"/api/outreach/{oid}/generate")
    assert r.status_code == 400 and "API key" in r.json()["detail"]
