import json
from pathlib import Path

import pandas as pd
import pytest

from job_goblin.sources import ats, base, jobspy_src, jobstreet, kalibrr, remoteok

FX = Path(__file__).parent / "fixtures"


def jf(name):
    return json.loads((FX / name).read_text())


def test_greenhouse():
    (j,) = ats.parse_greenhouse(jf("greenhouse.json"), "acme")
    assert j.title == "Software Engineer Intern" and j.remote and j.ats == "greenhouse"
    assert "Python and React" in j.description and j.is_internship


def test_lever():
    (j,) = ats.parse_lever(jf("lever.json"), "acme")
    assert j.company == "acme" and j.location == "Manila" and j.posted_at is not None


def test_ashby_skips_unlisted():
    jobs = ats.parse_ashby(jf("ashby.json"), "acme")
    assert [j.title for j in jobs] == ["Full Stack Developer"] and jobs[0].remote


def test_remoteok_filters_and_skips_legal():
    jobs = remoteok.parse_remoteok(jf("remoteok.json"))
    assert len(jobs) == 1 and jobs[0].salary_min == 50000 and jobs[0].region == "remote"
    assert jobs[0].salary_period == "yearly"


def test_kalibrr():
    (j,) = kalibrr.parse_kalibrr(jf("kalibrr.json"))
    assert j.location == "Pasig, Philippines" and "/c/sprout/jobs/276196/" in j.url
    assert "Python" in j.description


@pytest.mark.parametrize("extra,expected", [({"salary_interval": "month"}, "monthly"),
                                            ({"salary_interval": "year"}, "yearly"),
                                            ({"salary_interval": "sprint"}, ""), ({}, "")])
def test_kalibrr_pay_period_comes_from_the_listing(extra, expected):
    payload = {"jobs": [{"name": "Dev", "company_name": "Co", "base_salary": 30000, **extra}]}
    assert kalibrr.parse_kalibrr(payload)[0].salary_period == expected


def test_jobstreet():
    (j,) = jobstreet.parse_jobstreet((FX / "jobstreet.html").read_text())
    assert j.company == "Acme PH" and j.url == "https://ph.jobstreet.com/job/900"
    assert "Salary" in j.description


def test_jobspy_rows_handle_nan():
    rows = pd.DataFrame([
        {"site": "indeed", "job_url": "https://x/1", "title": "Dev", "company": "Co", "location": "Manila",
         "description": None, "min_amount": float("nan"), "max_amount": 5.0, "currency": "PHP",
         "date_posted": pd.Timestamp("2026-11-01").date(), "is_remote": False},
        {"site": "glassdoor", "job_url": None, "title": "Bad", "company": "Co"},
    ]).to_dict("records")
    jobs = jobspy_src.parse_jobspy_rows(rows)
    assert len(jobs) == 1 and jobs[0].salary_min is None and jobs[0].source == "indeed"


@pytest.mark.parametrize("interval,expected", [("Monthly", "monthly"), ("hourly", "hourly"),
                                               ("fortnightly", ""), (None, ""), (float("nan"), "")])
def test_jobspy_pay_period(interval, expected):
    row = {"site": "indeed", "job_url": "https://x/1", "title": "Dev", "company": "Co", "interval": interval}
    assert jobspy_src.parse_jobspy_rows([row])[0].salary_period == expected


def test_parse_dt_epoch_ms_and_iso():
    assert base.parse_dt(1795000000000).year == 2026
    assert base.parse_dt("2026-11-20T10:00:00-05:00").hour == 15
    assert base.parse_dt("garbage") is None


def test_robots_blocks(monkeypatch):
    class R:
        status_code = 200
        text = "User-agent: *\nDisallow: /private"
    base._robots_cache.clear()
    monkeypatch.setattr(base.httpx, "get", lambda *a, **k: R())
    assert not base.robots_allowed("https://site.test/private/x", "bot")
    assert base.robots_allowed("https://site.test/public", "bot")


def test_get_retry_cap(monkeypatch):
    calls = []

    def boom(*a, **k):
        calls.append(1)
        raise base.httpx.ConnectError("down")
    monkeypatch.setattr(base.httpx, "get", boom)
    monkeypatch.setattr(base.time, "sleep", lambda s: None)
    s = base.Source({"x": 1})
    s.http_cfg = {"delay_seconds": 0, "max_retries": 3, "timeout_seconds": 1, "user_agent": "t"}
    with pytest.raises(RuntimeError):
        s.get("https://x.test")
    assert len(calls) == 3


def test_workable():
    jobs = ats.parse_workable(jf("workable.json"), "fixture-co")
    assert len(jobs) == 3
    first, intern, bare = jobs
    assert first.source == "workable" and first.ats == "workable" and first.company == "Fixture Co"
    assert first.url.startswith("https://apply.workable.com/j/") and first.posted_at is not None
    assert first.location == "Singapore, Singapore" and first.region == "remote" and not first.remote
    assert intern.is_internship and "Japan" in intern.location
    assert bare.title == "Backend Intern" and bare.remote and bare.location == ""
    assert bare.description == "Learn Python" and bare.posted_at is None


def test_workable_philippines_is_ph_region_and_empty_payloads_are_safe():
    payload = {"name": "PH Co", "jobs": [{"title": "Dev Intern", "shortcode": "X", "url": "https://apply.workable.com/j/X",
                                          "country": "Philippines", "city": "Pasig"}]}
    (j,) = ats.parse_workable(payload, "ph-co")
    assert j.region == "ph" and j.location == "Pasig, Philippines"
    assert ats.parse_workable({}, "x") == [] and ats.parse_workable({"jobs": None}, "x") == []
