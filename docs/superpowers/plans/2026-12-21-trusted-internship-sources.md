# Trusted Internship Sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add more internship sources to Job Goblin, each Job carrying a visible, deterministic legitimacy verdict (Source trust tier plus Red flags).

**Architecture:** A pure module `job_goblin/legitimacy.py` assesses every `JobIn` (tier from its Source, flags from its text, pay and link). `pipeline.run_scrape` stores the verdict on `Job`, scoring skips Jobs with a hard flag, and the form filler asks for confirmation on flagged Jobs. New sources come last, after a recon task checks each site's robots.txt and terms.

**Tech Stack:** Python 3.12, SQLModel/SQLite, FastAPI, Typer, httpx, pytest, React 19 + TypeScript + Tailwind v4 (Vite).

**Spec:** `GLOSSARY.md` plus the decisions below (agreed in the grilling session of 2026-12-21).

## Decisions (from the grilling session)

- Single-user, local tool. Philippines first, then remote. Never auto-submit.
- Both layers: Source trust tier (`verified` / `listed` / `unverified`) and per-Job Red flags, shown as a badge with reasons. No AI call in the rules.
- Flagged Jobs stay visible. A **hard** flag skips AI scoring. The filler needs explicit confirmation on any Flagged Job. A flag can be dismissed per code per Job and stays dismissed across scrapes.
- Domain checks are string checks only: domain match, HTTPS, known ATS or board host. No DNS, WHOIS or paid reputation APIs.
- Source priority: official and institutional, then Workable and SmartRecruiters boards, then remote and global programs. Never Facebook, Telegram or LinkedIn. A site whose robots.txt or terms disallow automated access is skipped, with no workarounds.
- Internship means fixed-term, learner-oriented (OJT, practicum, co-op, apprenticeship, work immersion). "Management trainee" and graduate programs are not internships.

## Global Constraints

- Hard flag codes: `fee_request`, `messaging_only`, `sensitive_docs`, `shortener_link`.
- Soft flag codes: `free_mail`, `no_company`, `pay_implausible`, `domain_mismatch`, `insecure_link`, `thin_description`, `repost_spam`.
- Config lives in `config.yaml` under `legitimacy:` with `intern_max_monthly_php: 30000`, `usd_to_php: 58`, `thin_description_chars: 150`, `repost_min_companies: 3`.
- Never guess a pay period from the size of a salary. Only `monthly` and `yearly` periods are evaluated.
- Existing `data/jobs.db` keeps all rows (new columns go in `db._migrate`).
- Scraped text is untrusted: flag reasons are rendered as text nodes only.
- `GLOSSARY.md` terms are the vocabulary: Job, Source, Internship, Source trust tier, Red flag, Flagged Job.
- Run `pytest` with no network. HTML sources follow `respect_robots = True`.
- No commits until the user asks.

## Review Focus

- "No fees required" or "no registration fee" must not raise `fee_request` (Task 1).
- A dismissed flag stays dismissed after a re-scrape, and dismissing a hard flag lets scoring include the Job (Tasks 2, 3).
- A source name the module has never seen gets tier `unverified` and does not crash (Task 1).
- Missing, empty, huge or HTML-laden `description`, `company` and `url` never crash `assess` (Task 1).
- Salary of 0, unknown period or unknown currency never raises `pay_implausible` (Task 1).
- An old `jobs.db` without the new columns opens and keeps every row (Task 2).
- Applying to a Flagged Job without confirmation returns 409 and starts no process (Task 4).

---

### Task 1: Legitimacy module and internship classifier

**Files:**
- Create: `job_goblin/legitimacy.py`
- Modify: `job_goblin/models.py:44-46` (internship test), `config.yaml` (add `legitimacy:` block)
- Test: `tests/test_legitimacy.py`, `tests/test_core.py` (internship cases)

**Interfaces:**
- Produces:
  - `models.is_internship_title(title: str) -> bool`, used by `JobIn.is_internship`.
  - `legitimacy.Flag` (dataclass: `code: str`, `severity: Literal["hard","soft"]`, `reason: str`).
  - `legitimacy.Assessment` (dataclass: `tier: str`, `flags: list[Flag]`).
  - `legitimacy.assess(job, cfg: dict, repost_count: int = 0) -> Assessment`, where `job` is anything with `source, company, title, url, description, salary_min, salary_max, currency, salary_period` attributes (both `JobIn` and `Job`).
  - `legitimacy.description_fingerprint(text: str) -> str`.
  - `legitimacy.SOURCE_TIERS: dict[str, str]`.

- [ ] **Step 1: Write the failing tests** in `tests/test_legitimacy.py`, parametrized on small inline `JobIn` builders:
  - Tiers: `greenhouse`, `lever`, `ashby`, `workable`, `smartrecruiters` are `verified`; `kalibrr`, `jobstreet`, `indeed`, `glassdoor`, `remoteok` are `listed`; `"nonsense"` is `unverified`.
  - `fee_request`: "A registration fee of PHP 500 is required" and "training fee" raise it; "no registration fee", "No fees required", "zero deposit" do not.
  - `messaging_only`: "Message us on Telegram to apply" with an unknown-host url and no email raises it; the same text with a greenhouse url does not.
  - `sensitive_docs`: "send a photo of your government ID and bank account number" raises it; "bring your ID on day one" does not.
  - `shortener_link`: url `https://bit.ly/abc` raises it.
  - `free_mail`: "email hr@gmail.com" raises it; "email hr@acme.ph" does not.
  - `no_company`: company `"Confidential"` and `""` raise it.
  - `pay_implausible`: internship, `monthly`, `PHP`, `salary_max=60000` raises it; the same figure with `salary_period=""` does not; `USD` monthly 1500 raises it (1500 × 58 > 30000); salary 0 does not.
  - `domain_mismatch`: company "Acme Corp" with url `https://random-jobs.xyz/1` raises it; `https://acme.com/careers` and a known ATS host do not.
  - `insecure_link`: `http://acme.com/x` raises it.
  - `thin_description`: 40 characters raises it; `repost_spam`: `repost_count=3` raises it, `2` does not.
  - Hostile input: `description=None`-like empty, a 1 MB description, `<script>` in title and company, and a `url` of `"not a url"` all return an `Assessment` without raising.
  - `tests/test_core.py`: `is_internship_title` is true for "Software Engineer Intern", "OJT Developer", "IT Practicum", "Co-op Student", "Apprentice Developer", "Work Immersion"; false for "Management Trainee", "Graduate Program Engineer", "Internal Tools Engineer".
- [ ] **Step 2: Run to see failures:** `pytest tests/test_legitimacy.py tests/test_core.py -v` → FAIL (module missing).
- [ ] **Step 3: Implement `models.is_internship_title`** with a word-boundary regex (`intern|internship|ojt|practicum|co-?op|apprentice(ship)?|work immersion`) that returns false when the title also matches `management trainee|graduate (program|programme)`. `JobIn.is_internship` calls it.
- [ ] **Step 4: Implement `job_goblin/legitimacy.py`.** Hosts: a `KNOWN_HOSTS` set (greenhouse.io, lever.co, ashbyhq.com, workable.com, smartrecruiters.com, kalibrr.com, jobstreet.com, indeed.com, glassdoor.com, remoteok.com) and a `SHORTENERS` set (bit.ly, tinyurl.com, t.co, cutt.ly, linktr.ee, rb.gy, is.gd). Strip negated phrases (`no|zero|without|free of` followed by up to two words and `fee(s)|deposit|payment`) before searching for fee terms. `domain_mismatch` passes when the url host is a known host, or contains any alphanumeric token of length 4 or more from the company name. Read thresholds from `cfg.get("legitimacy", {})` with the defaults in Global Constraints. Each `Flag.reason` is one plain sentence.
- [ ] **Step 5: Add the `legitimacy:` block to `config.yaml`** with the four default values and a one-line comment each.
- [ ] **Step 6: Run** `pytest tests/test_legitimacy.py tests/test_core.py -v` → PASS.

### Task 2: Store the verdict and keep dismissals

**Files:**
- Modify: `job_goblin/models.py` (`Job` columns, helpers), `job_goblin/db.py` (`_migrate`, `upsert_jobs`, new `recheck_jobs`), `job_goblin/pipeline.py` (`run_scrape`), `job_goblin/cli.py` (`recheck` command)
- Test: `tests/test_core.py`

**Interfaces:**
- Consumes: `legitimacy.assess`, `legitimacy.description_fingerprint`.
- Produces:
  - `Job.trust_tier: str = ""`, `Job.red_flags: str = "[]"` (JSON list of `{code, severity, reason}`), `Job.flags_dismissed: str = "[]"` (JSON list of codes).
  - `Job.active_flags() -> list[dict]` (flags not dismissed), `Job.hard_flags() -> list[dict]` (active, severity `hard`).
  - `db.recheck_jobs(s: Session, cfg: dict) -> int` (re-assess every stored Job, never touches `flags_dismissed`, returns the number changed).
  - `job-goblin recheck` (CLI) calling `recheck_jobs`.

- [ ] **Step 1: Write failing tests:**
  - An old-schema database (a `job` table without the three columns) opens through `db.get_engine(tmp_path / "old.db")`, keeps its rows, and gains the columns with defaults.
  - `upsert_jobs` of a fee-request Job stores `trust_tier` and a `fee_request` hard flag; `hard_flags()` returns it.
  - `recheck_jobs` after a stored Job's `flags_dismissed` is `["fee_request"]` leaves it dismissed and `hard_flags()` empty.
  - A duplicate scrape of an existing Job refreshes `trust_tier` and `red_flags` but not `flags_dismissed`.
  - `run_scrape` with a fake source returning the same description under 3 companies sets `repost_spam` on all three.
- [ ] **Step 2: Run to see failures:** `pytest tests/test_core.py -v -k "flag or trust or recheck"` → FAIL.
- [ ] **Step 3: Implement the columns and helpers** in `models.py`, and the `ALTER TABLE` additions in `db._migrate` (`trust_tier VARCHAR NOT NULL DEFAULT ''`, `red_flags VARCHAR NOT NULL DEFAULT '[]'`, `flags_dismissed VARCHAR NOT NULL DEFAULT '[]'`).
- [ ] **Step 4: Implement the wiring.** In `run_scrape`, count `description_fingerprint` per distinct company across the batch to get each Job's `repost_count`; assess each `JobIn` before `upsert_jobs`; `upsert_jobs` takes an optional `assessments: dict[str, Assessment]` keyed by job hash and writes tier and flags on insert and on duplicate. Call `recheck_jobs` at the end of `run_scrape`. Add the `recheck` Typer command.
- [ ] **Step 5: Run** `pytest` → PASS.

### Task 3: Skip AI scoring for hard-flagged Jobs

**Files:**
- Modify: `job_goblin/matching.py:75-82` (`select_for_scoring`)
- Test: `tests/test_core.py`

**Interfaces:**
- Consumes: `Job.hard_flags()`.

- [ ] **Step 1: Write failing tests:** `select_for_scoring` omits a Job with an active hard flag, includes it once that flag is in `flags_dismissed`, and includes a Job with only soft flags. Asserts `score_job` is never called for the omitted Job.
- [ ] **Step 2: Run:** `pytest tests/test_core.py -v -k hard` → FAIL.
- [ ] **Step 3: Implement** the filter in `select_for_scoring` (before the prefilter score is computed).
- [ ] **Step 4: Run** `pytest` → PASS.

### Task 4: API and apply confirmation

**Files:**
- Modify: `job_goblin/server.py` (`job_out`, `get_job`, `open_form`, new dismiss route), `job_goblin/cli.py` (`apply` command)
- Test: `tests/test_core.py` (FastAPI `TestClient`, as existing server tests do, or the nearest equivalent)

**Interfaces:**
- Consumes: `Job.active_flags()`, `Job.trust_tier`.
- Produces:
  - `job_out` gains `trust_tier: str` and `flags: list[{code, severity, reason}]` (active only).
  - `POST /api/jobs/{job_id}/flags/{code}/dismiss` → `{"flags": [...]}`; 404 if the Job or an active flag with that code does not exist.
  - `POST /api/jobs/{job_id}/apply` accepts body `{"confirm_flagged": bool}` (default false); a Job with any active flag and `confirm_flagged` false returns **409** with `{"flags": [...]}` and starts no process.
  - `job-goblin apply <id> --confirm-flagged`: without the option, a Flagged Job prints the reasons and exits non-zero without opening a browser.

- [ ] **Step 1: Write failing tests:** the 409 case (monkeypatch `subprocess.Popen` and assert it was not called); apply with `confirm_flagged: true` calls it with `--confirm-flagged` in the arguments; dismiss removes the flag from `job_out` and keeps it after a second scrape; dismiss of an unknown code returns 404; the CLI exits non-zero for a flagged Job without the option.
- [ ] **Step 2: Run** the new tests → FAIL.
- [ ] **Step 3: Implement** the routes and the CLI option; the dismiss route appends the code to `flags_dismissed` once.
- [ ] **Step 4: Run** `pytest` → PASS.

### Task 5: GUI badge, filters, dismiss and confirm

**Files:**
- Modify: `frontend/src/lib/types.ts`, `frontend/src/lib/api.ts`, `frontend/src/components/JobRow.tsx`, `frontend/src/components/JobDrawer.tsx`, `frontend/src/routes/Jobs.tsx`; rebuild output in `job_goblin/web/`

**Interfaces:**
- Consumes: `trust_tier`, `flags`, the dismiss route, and `confirm_flagged` from Task 4.

- [ ] **Step 1: Types and API client:** extend the job type with `trust_tier` and `flags`; add `dismissFlag(jobId, code)` and make `openForm(jobId, confirmFlagged = false)` send `confirm_flagged`.
- [ ] **Step 2: `JobRow`** shows a trust badge (verified, listed, unverified, and a neutral "unchecked" for an empty tier) and a warning mark when `flags` is non-empty.
- [ ] **Step 3: `JobDrawer`** lists each flag's reason as plain text with a "Dismiss" button; the Apply action on a Flagged Job opens a confirm dialog naming the reasons before sending `confirm_flagged: true`. Dialogs stay outside `#smooth-wrapper` per CLAUDE.md.
- [ ] **Step 4: `Jobs.tsx`** gets a trust-tier select and a "Hide flagged" toggle, off by default; both filter client-side.
- [ ] **Step 5: Build and check:** `cd frontend && npm run build` succeeds with no type errors; open `job-goblin gui --no-open` and check the badge, the filters, dismiss and the confirm dialog with `/browse`, including under `prefers-reduced-motion`.

### Task 6: Source recon (gate for Tasks 7 and 8)

**Files:**
- Create: `docs/sources-recon.md`

- [ ] **Step 1: For each candidate**, record the robots.txt result for the paths we would fetch, the terms-of-use position on automated access, whether a public JSON endpoint exists, and one real sample response. Candidates: PhilJobNet (DOLE), DOST and DICT program pages, two or three university OJT portals, Workable's public account widget API, SmartRecruiters' public postings API.
- [ ] **Step 2: Mark each** `go`, `skip` or `needs-user-decision`, with the evidence (the robots.txt line or terms sentence). A `skip` is final: no workaround is attempted.
- [ ] **Step 3: Save one trimmed real response per `go` source** into `tests/fixtures/` (drop personal data and long bodies).
- [ ] **Step 4: Stop and show the user `docs/sources-recon.md`** before Task 7 or 8 starts.

### Task 7: Workable and SmartRecruiters boards

**Files:**
- Modify: `job_goblin/sources/ats.py` (two parsers and two entries in `AtsSource.fetch` specs), `config.yaml` (`ats_boards.workable`, `ats_boards.smartrecruiters`, PH-hiring slugs), `frontend/src/lib/constants.ts` (`SOURCE_LABEL`), `job_goblin/legitimacy.py` (tiers, already `verified`)
- Test: `tests/test_sources.py`

**Interfaces:**
- Produces: `parse_workable(payload: dict, slug: str) -> list[JobIn]` and `parse_smartrecruiters(payload: dict, slug: str) -> list[JobIn]` (set `source`, `ats`, `region`, `remote`, `posted_at` like the existing parsers).

- [ ] **Step 1: Write failing tests** against the fixtures from Task 6: field mapping, an internship title sets `is_internship`, a missing field yields an empty string and not an exception, and a payload with no jobs returns `[]`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the parsers and add them to the `specs` list; the endpoints are the ones Task 6 recorded as `go`.
- [ ] **Step 4: Add `SOURCE_LABEL` entries** and rebuild the frontend. **Step 5: Run** `pytest` → PASS.

### Task 8: Institutional source (only if Task 6 marks one `go`)

**Files:**
- Create: `job_goblin/sources/<name>.py` (one file per approved site), fixtures in `tests/fixtures/`
- Modify: `job_goblin/pipeline.py` (`REGISTRY`), `config.yaml` (toggle under `sources:`), `frontend/src/lib/constants.ts`, `job_goblin/legitimacy.py` (`SOURCE_TIERS` entry, `verified`)
- Test: `tests/test_sources.py`

**Interfaces:**
- Produces: a `Source` subclass with `respect_robots = True`, a pure `parse_<name>(raw) -> list[JobIn]`, and use of `base.search_terms` and `base.apply_limit`.

- [ ] **Step 1: Write failing parser tests** from the saved fixture. **Step 2: Run** → FAIL. **Step 3: Implement** the parser and the class. **Step 4: Register** it in `REGISTRY`, `config.yaml` and `SOURCE_LABEL`, then rebuild. **Step 5: Run** `pytest` → PASS, then one live `job-goblin scrape --source <name> --limit 5 --verbose` and report the count.

Remote and global internship programs (the third priority) need their own plan once Tasks 6 to 8 show how the verified-source pattern behaves.

### Task 9: Documentation

**Files:**
- Modify: `CLAUDE.md` (Sources section: the trust module, the `legitimacy:` config, the "skip, don't work around" rule), `README.md` (sources and trust badges), `GLOSSARY.md` (only if a term changed)

- [ ] **Step 1: Update the three docs** to match what shipped. **Step 2: Run** `pytest` and `cd frontend && npm run build` as the final check.

---

## Self-review

- **Spec coverage:** both trust layers (Tasks 1, 2), flag-don't-hide and hard-flag scoring skip (Tasks 2, 3), filler confirmation (Task 4), per-flag dismissal (Tasks 2, 4), UI (Task 5), source priority and robots/terms gate (Tasks 6 to 8), Internship definition (Task 1). The remote-programs source type is deliberately deferred to a later plan.
- **Order:** trust first (Tasks 1 to 5), so every new source is assessed from its first scrape.
- **Type consistency:** `Assessment.flags` holds `Flag`; stored form is `{code, severity, reason}` JSON; `hard_flags()` and `active_flags()` return that stored form.
