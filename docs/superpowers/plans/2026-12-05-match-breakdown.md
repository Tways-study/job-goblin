# Match Breakdown Bars Implementation Plan

> **For agentic workers:** execute with superpowers:executing-plans, task by task, test first.

**Goal:** Four rated, expandable match bars in the job drawer.

**Architecture:** AI rates skills and culture inside the existing scoring call and stores them on the job. A new `job_goblin/fit.py` computes pay and location from local preferences at request time and assembles all four bars. The web drawer only renders.

**Tech Stack:** Python, SQLModel/SQLite, FastAPI, plain JS/CSS, pytest.

**Spec:** `docs/superpowers/specs/2026-12-05-match-breakdown-design.md`

## Global Constraints
- Ratings: `excellent` / `good` / `fair` / `limited`, or none with a plain label.
- Preferences live in `data/preferences.json`, never `config.yaml`.
- Never guess a pay period from the size of a number.
- Existing `data/jobs.db` keeps all rows.
- Scraped and AI text is rendered as text only.
- No commits until the user asks.

## Review Focus
- An existing database without the new columns: opens, keeps rows, backfills RemoteOK/Kalibrr periods (Task 1).
- AI returns a missing or invalid rating: that bar shows "Not scored yet", scoring still saves (Task 2).
- Corrupt or hand-edited `preferences.json`: app uses empty preferences (Task 3).
- Salary of 0: treated as not listed (Task 3).
- Negative pay or unknown work setting sent to the API: 422, nothing written (Task 4).

### Task 1: Pay period and storage
**Files:** modify `models.py`, `db.py`, `sources/{jobspy_src,kalibrr,remoteok}.py`; test `tests/test_fit.py`, `tests/test_sources.py`.
**Produces:** `JobIn.salary_period: str = ""`, `Job.salary_period: str = ""`, `Job.match_breakdown: Optional[str] = None`, `Job.breakdown() -> dict`.
- [ ] Tests: old-schema database gains both columns, rows kept, remoteok→`yearly`, kalibrr→`monthly`, indeed→`""`; `upsert_jobs` fills an empty period on a duplicate only when the salary figures match; parsers set the period (jobspy from `interval`, only `yearly|monthly|weekly|daily|hourly`).
- [ ] Run, see them fail. Implement (`db._migrate(engine)` with `ALTER TABLE`, called after `create_all`). Run, pass.

### Task 2: AI ratings
**Files:** modify `matching.py`; test `tests/test_fit.py`.
**Produces:** `score_job(job, profile) -> (score, reasons, missing, breakdown)`; `breakdown = {"skills": {"rating", "note"}, "culture": {...}}`, culture rating may be `not_mentioned`; invalid entries are dropped.
- [ ] Tests: valid ratings stored on the job; invalid or absent ratings dropped while the score is saved.
- [ ] Fail, implement (extend `SCHEMA`/`SYSTEM`, `max_tokens=900`), pass.

### Task 3: Rules
**Files:** create `job_goblin/fit.py`; modify `config.py` (`PREFS_PATH`), `models.py`; test `tests/test_fit.py`.
**Produces:** `Preferences(target_pay: float|None, currency: "PHP"|"USD", settings: list["remote"|"hybrid"|"onsite"], cities: list[str])`; `fit.load_preferences()`, `fit.save_preferences(p)`; `fit.breakdown(job, prefs) -> list[{"key","title","rating","label","note"}]` in order skills, pay, culture, location.
- [ ] Tests: every pay row of the spec (including yearly/hourly conversion, currency mismatch, unknown period, min-only below target, salary 0); every location rule; unscored job still gets pay and location; corrupt file → defaults.
- [ ] Fail, implement, pass.

### Task 4: API
**Files:** modify `server.py`; test `tests/test_fit.py`.
**Produces:** `GET /api/jobs/{id}` adds `match`; `GET|PUT /api/preferences`.
- [ ] Tests: round trip; invalid body 422 and no file; job detail has four bars.
- [ ] Fail, implement, pass.

### Task 5: UI and docs
**Files:** modify `web/app.js`, `web/styles.css`, `README.md`, `CLAUDE.md`.
- [ ] Drawer section above "Why it fits": heading `NN% match` (or `Match breakdown`), four native `details` rows with title, rating word, bar, reason.
- [ ] Profile card "What you want": target pay, currency, work settings, cities, Save.
- [ ] Verify in a browser with a temporary data directory: bars render, open by keyboard, preferences save and change the bars, no console errors, narrow width.
- [ ] Verify live: Kalibrr and RemoteOK pay figures support the assumed periods; one real saved job scored on Meta with a made-up candidate returns both ratings.
- [ ] Full `pytest`.
