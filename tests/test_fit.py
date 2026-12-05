"""Match breakdown: pay period storage, AI ratings, pay/location rules, API."""
import json
import sqlite3

import pytest
from fastapi.testclient import TestClient
from sqlmodel import select

from job_goblin import config, db, fit, llm, matching, server
from job_goblin.models import Job, JobIn, Preferences, Profile


@pytest.fixture(autouse=True)
def prefs_file(tmp_path, monkeypatch):
    p = tmp_path / "preferences.json"
    monkeypatch.setattr(config, "PREFS_PATH", p)
    return p


@pytest.fixture
def eng(tmp_path, monkeypatch):
    e = db.get_engine(tmp_path / "t.db")
    monkeypatch.setattr(db, "_engine", e)
    return e


def job(**k):
    base = dict(hash="h", source="indeed", title="Developer", company="Acme", url="http://x",
                location="Makati, PH", currency="PHP", salary_period="monthly")
    base.update(k)
    return Job(**base)


def ji(**k):
    base = dict(source="indeed", title="Developer", company="Acme", location="Manila", url="http://x")
    base.update(k)
    return JobIn(**base)


# ---------------------------------------------------------------- storage

def test_old_database_gains_columns_and_keeps_rows(tmp_path):
    path = tmp_path / "old.db"
    db.get_engine(path).dispose()
    c = sqlite3.connect(path)
    c.execute("alter table job drop column salary_period")
    c.execute("alter table job drop column match_breakdown")
    cols = [r[1] for r in c.execute("pragma table_info(job)") if r[3] and r[4] is None and r[1] != "id"]
    for n, (source, low) in enumerate([("remoteok", 50000), ("kalibrr", 30000), ("indeed", 20000),
                                       ("kalibrr", None)]):
        row = {k: "" for k in cols}
        row.update(hash=str(n), source=source, salary_min=low, remote=0, is_internship=0,
                   prefilter_score=0, first_seen="2026-12-01 00:00:00")
        c.execute(f"insert into job ({','.join(row)}) values ({','.join('?' * len(row))})", list(row.values()))
    c.commit()
    c.close()
    with db.session(db.get_engine(path)) as s:
        jobs = s.exec(select(Job).order_by(Job.hash)).all()
    assert [j.salary_period for j in jobs] == ["yearly", "monthly", "", ""]
    assert all(j.match_breakdown is None for j in jobs)


@pytest.mark.parametrize("new_min,expected", [(100.0, "monthly"), (999.0, "")])
def test_rescrape_fills_period_only_when_figures_match(eng, new_min, expected):
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(salary_min=100.0, currency="PHP")])
        db.upsert_jobs(s, [ji(salary_min=new_min, currency="PHP", salary_period="monthly")])
        assert s.exec(select(Job)).one().salary_period == expected


# ---------------------------------------------------------------- AI ratings

def test_scoring_stores_ratings(eng, monkeypatch):
    reply = {"score": 70, "reasons": [], "missing_skills": [],
             "skills": {"rating": "good", "note": "Has Python"},
             "culture": {"rating": "not_mentioned", "note": ""}}
    monkeypatch.setattr(llm, "call_json", lambda *a, **k: reply)
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(description="python")])
        matching.score_new_jobs(s, Profile(skills=["Python"]), {})
        b = s.exec(select(Job)).one().breakdown()
    assert b["skills"] == {"rating": "good", "note": "Has Python"}
    assert b["culture"]["rating"] == "not_mentioned"


@pytest.mark.parametrize("bad", [{}, {"skills": "great", "culture": {"rating": "amazing"}},
                                 {"skills": {"rating": "not_mentioned"}}])
def test_bad_ratings_are_dropped_but_score_saves(eng, monkeypatch, bad):
    monkeypatch.setattr(llm, "call_json", lambda *a, **k: {"score": 55, **bad})
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(description="python")])
        matching.score_new_jobs(s, Profile(skills=["Python"]), {})
        j = s.exec(select(Job)).one()
    assert j.score == 55 and j.breakdown() == {}


# ---------------------------------------------------------------- pay rules

PAY = Preferences(target_pay=30000, currency="PHP")


@pytest.mark.parametrize("kw,rating,label", [
    (dict(salary_min=30000, salary_max=50000), "excellent", "Excellent"),
    (dict(salary_min=20000, salary_max=30000), "good", "Good"),
    (dict(salary_min=20000, salary_max=24000), "fair", "Fair"),
    (dict(salary_min=15000, salary_max=23999), "limited", "Limited"),
    (dict(salary_max=40000), "good", "Good"),
    (dict(salary_min=35000), "excellent", "Excellent"),
    (dict(salary_min=20000), None, "Can't compare"),
    (dict(salary_min=360000, salary_max=400000, salary_period="yearly"), "excellent", "Excellent"),
    (dict(salary_min=150, salary_max=200, salary_period="hourly"), "good", "Good"),
    (dict(salary_min=90000, salary_period=""), None, "Can't compare"),
    (dict(salary_min=90000, currency="USD"), None, "Can't compare"),
    (dict(), None, "Not listed"),
    (dict(salary_min=0, salary_max=0), None, "Not listed"),
])
def test_pay_rules(kw, rating, label):
    got = fit.pay_bar(job(**kw), PAY)
    assert (got["rating"], got["label"]) == (rating, label) and got["note"]


def test_pay_without_target():
    assert fit.pay_bar(job(salary_min=1), Preferences())["label"] == "Set your target pay"


# ---------------------------------------------------------------- location rules

@pytest.mark.parametrize("kw,prefs,rating", [
    (dict(remote=True, location="Remote"), dict(settings=["remote"], cities=["Cebu"]), "excellent"),
    (dict(), dict(settings=["onsite"], cities=["makati"]), "excellent"),
    (dict(title="Developer (Hybrid)"), dict(settings=["hybrid"], cities=["Makati"]), "excellent"),
    (dict(), dict(settings=["remote"], cities=["Makati"]), "fair"),
    (dict(), dict(settings=["onsite"]), "fair"),
    (dict(), dict(settings=["onsite"], cities=["Cebu"]), "limited"),
    (dict(), dict(settings=["remote"]), "limited"),
    (dict(), dict(cities=["Makati"]), "excellent"),
])
def test_location_rules(kw, prefs, rating):
    assert fit.location_bar(job(**kw), Preferences(**prefs))["rating"] == rating


def test_location_without_preferences():
    assert fit.location_bar(job(), Preferences())["label"] == "Set your preference"


# ---------------------------------------------------------------- assembly

def test_unscored_job_still_gets_pay_and_location():
    bars = fit.breakdown(job(salary_min=40000), Preferences(target_pay=30000, settings=["onsite"]))
    assert [b["key"] for b in bars] == ["skills", "pay", "culture", "location"]
    assert [b["label"] for b in bars] == ["Not scored yet", "Excellent", "Not scored yet", "Fair"]


def test_scored_job_uses_stored_ratings():
    j = job(score=70, match_breakdown=json.dumps({"skills": {"rating": "good", "note": "n"},
                                                  "culture": {"rating": "not_mentioned", "note": ""}}))
    bars = fit.breakdown(j, Preferences())
    assert (bars[0]["label"], bars[2]["label"], bars[2]["rating"]) == ("Good", "Not mentioned", None)


@pytest.mark.parametrize("text", ["{not json", '{"target_pay": -5}', "[]"])
def test_corrupt_preferences_fall_back_to_defaults(prefs_file, text):
    prefs_file.write_text(text)
    assert fit.load_preferences() == Preferences()


# ---------------------------------------------------------------- API

def test_preferences_round_trip_and_job_detail(eng):
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(salary_min=40000.0, currency="PHP", salary_period="monthly")])
    c = TestClient(server.app)
    body = {"target_pay": 30000, "currency": "PHP", "settings": ["onsite"], "cities": [" Manila ", ""]}
    assert c.put("/api/preferences", json=body).status_code == 200
    assert c.get("/api/preferences").json()["cities"] == ["Manila"]
    bars = c.get("/api/jobs/1").json()["match"]
    assert [b["rating"] for b in bars] == [None, "excellent", None, "excellent"]


@pytest.mark.parametrize("body", [{"target_pay": -1}, {"settings": ["moon"]}, {"currency": "EUR"}])
def test_invalid_preferences_are_refused(prefs_file, body):
    assert TestClient(server.app).put("/api/preferences", json=body).status_code == 422
    assert not prefs_file.exists()
