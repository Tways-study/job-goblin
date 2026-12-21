import json
import sqlite3

import pytest
from sqlmodel import select

from job_goblin import db, legitimacy, matching, pipeline
from job_goblin.models import Job, JobIn

FEE = "A registration fee of PHP 500 is required to start. " + "Great mentors and projects. " * 8


def ji(title="Software Intern", company="Acme Corp", loc="Manila", **k):
    base = dict(source="kalibrr", title=title, company=company, location=loc,
                url="https://acme.com/j", description="Build real products with mentors. " * 6)
    base.update(k)
    return JobIn(**base)


@pytest.fixture
def eng(tmp_path):
    return db.get_engine(tmp_path / "t.db")


def test_old_database_gains_trust_columns_and_keeps_rows(tmp_path):
    path = tmp_path / "old.db"
    db.get_engine(path).dispose()
    c = sqlite3.connect(path)
    for col in ("trust_tier", "red_flags", "flags_dismissed"):
        c.execute(f"alter table job drop column {col}")
    cols = [r[1] for r in c.execute("pragma table_info(job)") if r[3] and r[4] is None and r[1] != "id"]
    row = {k: "" for k in cols}
    row.update(hash="h", source="kalibrr", remote=0, is_internship=0, prefilter_score=0,
               first_seen="2026-12-01 00:00:00")
    c.execute(f"insert into job ({','.join(row)}) values ({','.join('?' * len(row))})", list(row.values()))
    c.commit()
    c.close()
    with db.session(db.get_engine(path)) as s:
        j = s.exec(select(Job)).one()
    assert (j.trust_tier, j.active_flags(), j.flags_dismissed) == ("", [], "[]")


def test_upsert_stores_tier_and_flags(eng):
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(description=FEE)])
        j = s.exec(select(Job)).one()
        assert j.trust_tier == "listed"
        assert [f["code"] for f in j.hard_flags()] == ["fee_request"]
        assert j.hard_flags()[0]["reason"]


def test_rescrape_refreshes_flags_but_keeps_dismissals(eng):
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(description=FEE)])
        j = s.exec(select(Job)).one()
        j.flags_dismissed = json.dumps(["fee_request"])
        s.add(j)
        s.commit()
        db.upsert_jobs(s, [ji(description=FEE)])
        s.refresh(j)
        assert j.flags_dismissed == '["fee_request"]'
        assert j.hard_flags() == []
        assert "fee_request" in [f["code"] for f in json.loads(j.red_flags)]


def test_recheck_assesses_old_rows_and_keeps_dismissals(eng):
    with db.session(eng) as s:
        s.add(Job(hash="a", source="kalibrr", title="Intern", company="Acme Corp", url="https://acme.com/1",
                  description=FEE))
        s.add(Job(hash="b", source="kalibrr", title="Intern", company="Acme Corp 2", url="https://acme.com/2",
                  description=FEE, flags_dismissed='["fee_request"]'))
        s.commit()
        assert db.recheck_jobs(s, {}) == 2
        a, b = s.exec(select(Job).order_by(Job.hash)).all()
        assert a.trust_tier == "listed" and [f["code"] for f in a.hard_flags()] == ["fee_request"]
        assert b.hard_flags() == []


def test_run_scrape_marks_reposts_across_companies(eng):
    text = "Exactly the same text posted by many. " * 8

    class Spam:
        def __init__(self, cfg): pass
        def fetch(self, limit=None):
            return [ji(company=f"Firm Number{n}", description=text, url=f"https://firmnumber{n}.com/j")
                    for n in range(3)]
    pipeline.run_scrape(cfg={}, engine=eng, registry={"spam": Spam})
    with db.session(eng) as s:
        for j in s.exec(select(Job)).all():
            assert "repost_spam" in [f["code"] for f in j.active_flags()]


def test_repost_counts_distinct_companies():
    a, b = ji(company="A"), ji(company="B")
    counts = legitimacy.repost_counts([a, a, b])
    assert counts[legitimacy.description_fingerprint(a.description)] == 2


# ---- Task 3: scoring skips hard-flagged jobs

def mkjob(h, flags="[]", dismissed="[]"):
    return Job(hash=h, source="kalibrr", title="Software Engineer Intern", company="c", url="u",
               description="python " * 5, red_flags=flags, flags_dismissed=dismissed)


HARD = json.dumps([{"code": "fee_request", "severity": "hard", "reason": "r"}])
SOFT = json.dumps([{"code": "free_mail", "severity": "soft", "reason": "r"}])
CFG = {"target_roles": ["software engineer"], "include_internships": True}


def test_select_for_scoring_skips_hard_flags():
    jobs = [mkjob("hard", HARD), mkjob("soft", SOFT), mkjob("clean"),
            mkjob("dismissed", HARD, '["fee_request"]')]
    got = {j.hash for j in matching.select_for_scoring(jobs, [], CFG, 10)}
    assert got == {"soft", "clean", "dismissed"}


# ---- Task 4: API and apply confirmation

from fastapi.testclient import TestClient  # noqa: E402
from typer.testing import CliRunner  # noqa: E402

from job_goblin import cli, config, server  # noqa: E402


@pytest.fixture
def api(eng, monkeypatch):
    monkeypatch.setattr(db, "_engine", eng)
    return TestClient(server.app)


def seed(eng, **k):
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(**k)])


def test_job_out_carries_tier_and_active_flags(api, eng):
    seed(eng, description=FEE)
    out = api.get("/api/jobs").json()[0]
    assert out["trust_tier"] == "listed"
    assert out["flags"][0]["code"] == "fee_request" and out["flags"][0]["severity"] == "hard"
    assert api.get("/api/jobs/1").json()["flags"][0]["reason"]


def test_dismiss_flag_and_unknown_codes(api, eng):
    seed(eng, description=FEE)
    r = api.post("/api/jobs/1/flags/fee_request/dismiss")
    assert r.status_code == 200 and r.json()["flags"] == []
    assert api.post("/api/jobs/1/flags/fee_request/dismiss").status_code == 404
    assert api.post("/api/jobs/1/flags/nope/dismiss").status_code == 404
    assert api.post("/api/jobs/99/flags/fee_request/dismiss").status_code == 404
    seed(eng, description=FEE)  # re-scrape keeps it dismissed
    assert api.get("/api/jobs").json()[0]["flags"] == []


def test_apply_to_flagged_job_needs_confirmation(api, eng, monkeypatch):
    seed(eng, description=FEE)
    calls = []

    class P:
        pid = 1
    monkeypatch.setattr(server.subprocess, "Popen", lambda cmd, **k: calls.append(cmd) or P())
    monkeypatch.setattr(server, "need_key", lambda: None)
    r = api.post("/api/jobs/1/apply")
    assert r.status_code == 409 and r.json()["detail"]["flags"][0]["code"] == "fee_request"
    assert calls == []
    assert api.post("/api/jobs/1/apply", json={"confirm_flagged": False}).status_code == 409
    assert api.post("/api/jobs/1/apply", json={"confirm_flagged": True}).status_code == 200
    assert "--confirm-flagged" in calls[0]


def test_apply_to_clean_job_needs_no_confirmation(api, eng, monkeypatch):
    seed(eng)
    calls = []

    class P:
        pid = 1
    monkeypatch.setattr(server.subprocess, "Popen", lambda cmd, **k: calls.append(cmd) or P())
    monkeypatch.setattr(server, "need_key", lambda: None)
    assert api.post("/api/jobs/1/apply").status_code == 200
    assert "--confirm-flagged" not in calls[0]


def test_cli_refuses_flagged_job_without_option(eng, monkeypatch):
    seed(eng, description=FEE)
    monkeypatch.setattr(db, "_engine", eng)
    res = CliRunner().invoke(cli.app, ["apply", "1"])
    assert res.exit_code != 0 and "fee" in (res.output + str(res.exception)).lower()
