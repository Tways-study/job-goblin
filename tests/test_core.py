import json
import re
from pathlib import Path

import pytest
from sqlmodel import select

from job_goblin import config, db, insights, llm, matching, pipeline, profile
from job_goblin.apply import filler
from job_goblin.models import Job, JobIn, Profile

CFG = {"target_roles": ["software engineer", "backend developer"], "keywords": ["python"],
       "exclude_title_keywords": ["sales"], "include_internships": True}


def ji(title="Software Engineer", company="Acme", loc="Manila", **k):
    return JobIn(source="t", title=title, company=company, location=loc, url="http://x", **k)


@pytest.fixture
def eng(tmp_path):
    return db.get_engine(tmp_path / "t.db")


def test_dedupe_by_company_title_location(eng):
    with db.session(eng) as s:
        new, dupes = db.upsert_jobs(s, [ji(), ji(title="software  ENGINEER", company="ACME"),
                                        ji(loc="Cebu")])
        assert (new, dupes) == (2, 1)
        assert db.upsert_jobs(s, [ji()]) == (0, 1)


def test_pipeline_isolates_failing_source(eng):
    class Good:
        def __init__(self, cfg): pass
        def fetch(self, limit=None): return [ji()]

    class Bad(Good):
        def fetch(self, limit=None): raise RuntimeError("markup changed")
    res = pipeline.run_scrape(cfg={}, engine=eng, registry={"bad": Bad, "good": Good})
    by = {r.name: r for r in res.sources}
    assert "markup changed" in by["bad"].error and by["good"].new == 1


def mk(title, desc="", intern=False):
    return Job(hash=title, source="t", title=title, company="c", url="u", description=desc,
               is_internship=intern)


def test_prefilter():
    good = matching.prefilter_score(mk("Backend Developer", "python api"), ["Python"], CFG)
    meh = matching.prefilter_score(mk("Barista"), ["Python"], CFG)
    assert good > meh >= 0
    assert matching.prefilter_score(mk("Sales Engineer"), [], CFG) == -1
    intern = matching.prefilter_score(mk("Software Engineer Intern", intern=True), [], CFG)
    assert intern > matching.prefilter_score(mk("Software Engineer"), [], CFG)


def test_select_top_n():
    jobs = [mk("Software Engineer"), mk("Sales Rep"), mk("Barista")]
    sel = matching.select_for_scoring(jobs, [], CFG, 1)
    assert [j.title for j in sel] == ["Software Engineer"]


def test_scoring_with_mocked_claude(eng, monkeypatch):
    monkeypatch.setattr(llm, "call_json", lambda *a, **k: {"score": 142, "reasons": ["fit"], "missing_skills": ["Go"]})
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji(description="python")])
        n = matching.score_new_jobs(s, Profile(skills=["Python"]), CFG)
        j = s.exec(select(Job)).one()
        assert n == 1 and j.score == 100 and j.reasons() == ["fit"] and j.missing() == ["Go"]


def J(skills, region="ph", comp="c", smin=None, smax=None, cur=""):
    return Job(hash=str(id(skills)) + comp + region, source="t", title="t", company=comp, url="u",
               region=region, skills=json.dumps(skills), salary_min=smin, salary_max=smax, currency=cur)


def test_insights_math():
    jobs = [J(["python", "sql"]), J(["python"]), J(["react"], region="remote")]
    c, total = insights.demand(jobs, "all")
    assert total == 3 and c["python"] == 2
    c_ph, t_ph = insights.demand(jobs, "ph")
    assert t_ph == 2 and "react" not in c_ph
    rows = insights.gap(["Python", "JS"], c, total)
    assert rows[0] == {"skill": "python", "count": 2, "pct": 66.7, "have": True}
    assert next(r for r in rows if r["skill"] == "sql")["have"] is False
    assert insights.trends(c, {"python": 1}) == {"python": 1, "sql": 1, "react": 1}
    assert insights.norm_skill("NodeJS") == "node.js"


def test_salary_stats_per_currency():
    st = insights.salary_stats([J([], smin=100, smax=200, cur="USD"), J([], smin=300, smax=300, cur="USD"),
                                J([], smin=10, smax=20, cur="PHP")])
    assert st["USD"]["median"] == 225 and st["PHP"]["n"] == 1


def test_skill_extraction_cached(eng, monkeypatch):
    calls = []
    monkeypatch.setattr(llm, "call_json", lambda *a, **k: calls.append(1) or {"skills": ["Python", "NodeJS"]})
    with db.session(eng) as s:
        db.upsert_jobs(s, [ji()])
        assert insights.extract_skills(s) == 1
        assert insights.extract_skills(s) == 0  # cached
        assert s.exec(select(Job)).one().skill_list() == ["node.js", "python"]
    assert len(calls) == 1


def test_missing_resume_clear_message(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "RESUME_PATH", tmp_path / "nope.pdf")
    with pytest.raises(config.ConfigError, match="resume"):
        profile.read_resume_text()


def test_missing_api_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    with pytest.raises(config.ConfigError, match="ANTHROPIC_API_KEY"):
        config.require_api_key()


def test_cost_math():
    assert llm.compute_cost(1_000_000, 0, 0, 0) == pytest.approx(3.0)


def test_filler_never_clicks_or_submits():
    src = Path(filler.__file__).read_text()
    code = "\n".join(l for l in src.splitlines() if not l.strip().startswith(("#", '"""')))
    assert not re.search(r"\.click\(|\.submit\(|press\(|dispatch_event|requestSubmit", code)


def test_filler_urls_and_names():
    assert filler.split_name("Ada Lovelace King") == ("Ada", "Lovelace King")
    j = Job(hash="h", source="lever", title="t", company="c", url="https://jobs.lever.co/a/1", ats="lever")
    assert filler.application_url(j).endswith("/apply")


# ---- internships ----
def test_search_terms_add_internship_variants_interleaved():
    from job_goblin.sources.base import search_terms
    t = search_terms({"target_roles": ["backend developer", "frontend developer"], "include_internships": True})
    assert "backend developer intern" in t and "OJT developer" in t
    assert any("intern" in x for x in t[:4]), "internships must appear within the first four terms"
    assert any("intern" not in x for x in t[:4])


def test_search_terms_internships_off_keeps_roles_only():
    from job_goblin.sources.base import search_terms
    assert search_terms({"target_roles": ["backend developer"], "include_internships": False}) == ["backend developer"]


def test_apply_limit_reserves_room_for_internships():
    from job_goblin.models import JobIn
    from job_goblin.sources.base import apply_limit
    mk = lambda i, title: JobIn(source="x", title=title, company=f"c{i}", url="u")
    jobs = [mk(i, "Software Engineer") for i in range(30)] + [mk(100 + i, "Software Engineering Intern") for i in range(6)]
    out = apply_limit(jobs, 10, {"include_internships": True})
    assert len(out) == 10 and sum(j.is_internship for j in out) == 5
    off = apply_limit(jobs, 10, {"include_internships": False})
    assert not any(j.is_internship for j in off)
    few = apply_limit(jobs[:30] + jobs[30:32], 10, {})
    assert len(few) == 10 and sum(j.is_internship for j in few) == 2
