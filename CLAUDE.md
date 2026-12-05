# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Job Goblin (package and CLI: `job-goblin`; Python import name: `job_goblin`): a local, single-user tool that scrapes tech jobs and internships (Philippines first, then remote/global), scores them against a resume with an AI model (Claude or Meta), and prepares applications for the user to review and submit.

For codebase questions, query the knowledge graph in `graphify-out/` first (`graphify query "<question>"`). It is gitignored and can lag behind the source.

## Commands

```bash
source .venv/bin/activate
pip install -r requirements.txt        # includes `-e .`
playwright install chromium

pytest                                 # all tests; no network or API key needed
pytest tests/test_sources.py           # one file
pytest tests/test_core.py::test_prefilter

job-goblin scrape --limit 20 [--source kalibrr] [--verbose]
job-goblin score | insights | apply <job_id> | login jobstreet
job-goblin gui [--port 8765] [--no-open]   # FastAPI + static frontend
job-goblin dashboard                       # older Streamlit UI (app/dashboard.py), kept for reference
```

No linter, formatter or frontend build step is configured. Python 3.12+.

`score`, `insights` and `apply` need the active provider's key in `.env` (`ANTHROPIC_API_KEY`, or `MODEL_API_KEY` with `JOB_GOBLIN_PROVIDER=meta`); the profile they use is built from `data/resume.pdf`.

## Product rules

- **Never auto-submit.** `apply/filler.py` only fills fields and uploads files; it clicks no buttons.
- **Outreach never contacts or looks up anyone.** It drafts text and logs what the user did; contact details are typed in by hand.
- No LinkedIn scraping.
- Everything personal stays local in `data/` (gitignored). `config.yaml` is committed and holds nothing personal.
- The GUI binds to 127.0.0.1 only.

## Architecture

`cli.py` (Typer) and `server.py` (FastAPI) are two thin front ends over the same modules. Put logic in the modules so both can use it.

Data flow:

1. `sources/*` each subclass `Source` and return normalized `JobIn` objects.
2. `pipeline.run_scrape` runs them in isolation (one failure never stops the run) and `db.upsert_jobs` dedupes by hash of normalized company + title + location.
3. `profile.py` turns the resume PDF into a cached `data/profile.json`.
4. `matching.py` runs a free keyword prefilter (-1 means excluded), then sends only the top N to the model.
5. `insights.py` extracts skills per job (cached on `Job.skills`) and computes demand/gap from them.
6. `apply/tailor.py` writes the cover letter and screening answers, `apply/tracker.py` stores application status, `apply/filler.py` fills Greenhouse/Lever/Ashby forms in Playwright.

### AI calls

All go through `llm.call_json` (structured output) or `llm.call_text`. The provider (`JOB_GOBLIN_PROVIDER`: `anthropic` default, or `meta`) is defined in `config.PROVIDERS`; both use the `anthropic` SDK, Meta through its compatible Messages API. Meta only supports `tool_choice: auto`, so on Meta `call_json` uses `output_config.format` (JSON schema) and parses the text block; on Claude it forces a single tool. On Meta, `llm._create` also sets low effort and adds `max_tokens` headroom because its models always reason. Calls add prompt caching on the system prompt plus `profile_context()` (keep its output stable, it is the cached prefix) and write a `UsageLog` row priced from `llm.PRICES`. The model is the provider default, overridable with `JOB_GOBLIN_MODEL`. Tests mock `call_json`/`call_text` or `llm._client`.

### Match breakdown

`fit.breakdown` builds the four drawer bars at request time: skills and culture from `Job.match_breakdown` (written by `matching`), pay and location by rules against `data/preferences.json`. Never guess a pay period from the size of a salary.

### Storage

SQLModel on SQLite (`data/jobs.db`); all tables are in `models.py`. There are no migrations: `create_all` creates missing tables but does not add columns to an existing database, so add new `job` columns to `db._migrate`. Tests use `db.get_engine(tmp_path / ...)` or monkeypatch `db._engine`.

### Sources

Parsing lives in pure `parse_*` functions tested against `tests/fixtures/`. Fetching uses `Source.get` (delay, retries, user agent; HTML scrapers set `respect_robots = True`). Use `base.search_terms` and `base.apply_limit` so internships are not crowded out by full-time roles. JobStreet blocks plain HTTP and uses Playwright instead.

A new source needs: the class, an entry in `pipeline.REGISTRY`, a toggle under `sources:` in `config.yaml`, and a label in `SOURCE_LABEL` in `web/app.js`.

`filler.py`, JobStreet and `job-goblin login` share one persistent browser profile (`data/browser_profile`).

### GUI (`server.py` + `job_goblin/web/`)

- Slow work (scrape, score, insights, AI generation) goes through `start_task`, which runs one thread per task kind and is polled at `/api/tasks/{id}`. Task state is in memory only.
- The form filler is launched as a separate `job_goblin.cli apply` subprocess.
- `config.load_config` is cached: call `load_config.cache_clear()` after writing `config.yaml`. Set `llm._client = None` after the API key or provider may have changed.
- Saving settings from the GUI rewrites `config.yaml` without its comments (previous copy in `config.yaml.bak`). Only `SETTINGS_KEYS` are editable.
- The static mount at `/` must stay the last route, or it shadows `/api`.
- Scraped text is untrusted: `app.js` builds DOM with `textContent` (never `innerHTML` on data), links pass through `_safe_url`/`safeUrl`, and the `local_only` middleware rejects foreign Host and Origin headers.
- Frontend is plain HTML/CSS/JS with no framework.

Logo sources and exports are in `branding/`; the app serves its own copies of the icons from `job_goblin/web/`.
