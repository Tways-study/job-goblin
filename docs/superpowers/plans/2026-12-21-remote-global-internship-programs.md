# Remote and Global Internship Programs Implementation Plan (DRAFT)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Status: draft.** Tasks 1 to 3 are specified. Tasks 4 and 5 depend on the recon and yield results of Task 1 and are outlined only. Answer the "Decisions needed" first.

**Goal:** Surface remote and global internships and structured programs that a Philippine student can actually join, each with the trust verdict and an "open to the Philippines" eligibility verdict.

**Architecture:** A pure `eligibility.py` classifies a Job as `open`, `restricted` or `unknown` for a Philippine resident, from its text. A curated, user-reviewed `programs:` list in `config.yaml` covers annual programs that are not postings (no scraping, `verified` tier). Feed or API sources are added only if recon allows automated access and a one-time yield check finds enough Philippine-eligible internships.

**Tech Stack:** Python 3.12, SQLModel/SQLite, FastAPI, httpx, pytest, React 19 + TypeScript (Vite).

**Spec:** `GLOSSARY.md`; the decisions of the 2026-12-21 grilling session; `docs/superpowers/plans/2026-12-21-trusted-internship-sources.md` (the trust layer this builds on).

## Why this is a separate plan

Remote and global postings differ from Philippine ones in one way the trust layer does not cover: many are real but closed to you ("US only", "must be authorized to work in the EU"). That is not a scam signal, so it must not be a Red flag. It needs its own verdict and filter.

## Decisions needed (answer before Task 3)

1. **Eligibility as its own field, not a Red flag.** Recommended: yes. `Job.eligibility` is `open`, `restricted` or `unknown`; the Jobs page gets an "Open to the Philippines" filter, on by default for the Remote region. Alternative: a soft flag, which would also trigger the fill-form confirmation and "Hide flagged" for honest jobs.
2. **Programs list location.** Recommended: a `programs:` list in `config.yaml` (name, organizer, url, opens, closes, notes), edited by hand. Alternative: a separate `data/programs.yaml`, kept out of git.
3. **Yield bar for a feed source.** Recommended: build a feed source only if a one-off run finds at least 5 internships marked `open` or `unknown`-but-remote in a single fetch. Otherwise the source adds noise.
4. **Candidate scope.** Recommended: Remotive (public API), We Work Remotely (RSS), Himalayas (API), plus the curated programs (MLH Fellowship, Outreachy, Google Summer of Code). Not recommended: GitHub internship lists (almost entirely US and Canada only), Wellfound and Internshala (block automation or irrelevant).

## Global Constraints

- All rules from the first plan hold: never auto-submit, no LinkedIn, local only, scraped text is untrusted, skip a site that refuses automated access with no workaround, new `job` columns go in `db._migrate`.
- New sources must register a tier in `legitimacy.SOURCE_TIERS`, a `SOURCE_LABEL` in `frontend/src/lib/constants.ts`, a toggle under `sources:` in `config.yaml`, and an entry in `pipeline.REGISTRY`.
- Eligibility is a judgment from text. It never claims `open` without positive evidence; absence of a restriction is `unknown`.
- Respect each API's published limits and attribution rules. Remotive documents a low request rate; fetch at most once per scrape and cache nothing beyond the normal job rows.

## Review Focus

- "Worldwide", "work from anywhere" and "Philippines" must classify as `open` (Task 2).
- "US only", "must be authorized to work in the United States", "EU residents", "Canada only" must classify as `restricted`, including when a sentence also says "remote" (Task 2).
- A posting that lists many countries including the Philippines is `open`; one that lists countries without it is `restricted` (Task 2).
- Empty, huge or non-English text never crashes and returns `unknown` (Task 2).
- An old `jobs.db` without the `eligibility` column opens and keeps its rows (Task 3).
- A program whose `closes` date has passed is shown as closed, not hidden silently (Task 5).

---

### Task 1: Recon and yield check (gate)

**Files:**
- Create: `docs/sources-recon-remote.md`

- [ ] **Step 1:** For Remotive, We Work Remotely, Himalayas, MLH, Outreachy and Google Summer of Code, record robots.txt, the API or feed URL, the published usage and attribution rules, and one real response. Early findings (2026-12-21): We Work Remotely allows `/`; Himalayas allows `/` but disallows search and paging URLs, so only its documented API is a candidate; MLH allows its public pages; Remotive disallows `/jobs/*` pages, so only its documented public API is a candidate; the GSoC site returns 404 for robots.txt. Terms still need reading.
- [ ] **Step 2:** For each source marked `go`, fetch once and count internships with `eligibility` judged by hand. Record the count.
- [ ] **Step 3:** Mark each `go`, `skip` or `needs-user-decision`, with the evidence, and apply decision 3. **Stop and show the user** before Tasks 4 and 5.

### Task 2: Eligibility classifier

**Files:**
- Create: `job_goblin/eligibility.py`
- Test: `tests/test_eligibility.py`

**Interfaces:**
- Produces: `eligibility.assess(job) -> Literal["open", "restricted", "unknown"]`, where `job` is anything with `title`, `location`, `description`, `remote`, `region` attributes (both `JobIn` and `Job`).

- [ ] **Step 1: Write the failing tests** (parametrized text and expected verdict):
  - `open`: "Worldwide", "Work from anywhere", "Open to applicants in the Philippines", "APAC (Philippines, Singapore, India)".
  - `restricted`: "US only", "Must be authorized to work in the United States", "EU residents only", "Canada only", "Remote (US)", "Remote - UK" with no worldwide wording.
  - `unknown`: "Remote" alone, empty text, a 1 MB description, text in another language.
  - `region == "ph"` always returns `open`.
  - A text with both "remote" and "US only" is `restricted`.
- [ ] **Step 2:** Run `pytest tests/test_eligibility.py -v` and see it fail.
- [ ] **Step 3: Implement `assess`.** Bounded regexes over the first 30,000 characters (the same guard as `legitimacy.py`). Order: `region == "ph"` or a Philippines mention returns `open`; a worldwide phrase returns `open`; a restriction phrase returns `restricted`; otherwise `unknown`.
- [ ] **Step 4:** Run the tests and the hostile-input timing check (each call under 1 second) and see them pass.

### Task 3: Store, expose and filter eligibility

**Files:**
- Modify: `job_goblin/models.py` (`Job.eligibility: str = ""`), `job_goblin/db.py` (`_migrate`, `upsert_jobs`, `recheck_jobs`), `job_goblin/server.py` (`job_out`), `frontend/src/lib/types.ts`, `frontend/src/routes/Jobs.tsx`, `frontend/src/components/JobRow.tsx`; rebuild `job_goblin/web/`
- Test: `tests/test_trust.py` (or a new `tests/test_eligibility_store.py`)

**Interfaces:**
- Consumes: `eligibility.assess`.
- Produces: `Job.eligibility` (`""` until checked), `job_out["eligibility"]`, and a Jobs filter value `eligibility: "any" | "open"`.

- [ ] **Step 1: Write the failing tests:** an old database without the column opens and keeps its rows; `upsert_jobs` stores the verdict on new and duplicate rows; `recheck_jobs` fills it for old rows; `/api/jobs` includes it.
- [ ] **Step 2:** Run and see them fail. **Step 3:** Implement the column, `_migrate` entry and wiring next to the existing verdict code.
- [ ] **Step 4:** Add the "Open to the Philippines" toggle (a client-side filter that keeps `open` and `unknown`, hides `restricted`) and a small "Restricted" tag on rows. Rebuild with `npm run build`.
- [ ] **Step 5:** Run `pytest`; check the toggle in the browser against a temporary database.

### Task 4: Feed sources (outline, depends on Task 1)

One task per source marked `go` with enough yield. Each follows the existing source pattern: a pure `parse_<name>` function with a saved fixture, a `Source` subclass using `Source.get`, an entry in `pipeline.REGISTRY`, a `sources:` toggle, a `SOURCE_LABEL`, and a `SOURCE_TIERS` entry (`listed` for moderated boards). Use `base.search_terms` and `base.apply_limit`.

### Task 5: Curated programs (outline, depends on decision 2)

A `programs:` list in `config.yaml` read by a `ProgramsSource` that turns each entry into a `JobIn` with `source="programs"`, tier `verified`, `region="remote"`, and the entry's dates in the description. A program past its `closes` date is kept and labelled closed. Seed with MLH Fellowship, Outreachy and Google Summer of Code, with URLs and dates entered by hand from each organizer's own page, and a test that the parser rejects an entry with a non-HTTPS URL.

### Task 6: Documentation

Update `CLAUDE.md` (Sources and Legitimacy sections), `GLOSSARY.md` (add **Eligibility** and **Program**, once the decisions are made), `README.md`, and `CHANGELOG.md`.

---

## Self-review

- **Coverage:** eligibility (Tasks 2, 3), recon and yield gate (Task 1), feeds (Task 4), programs (Task 5), docs (Task 6). Tasks 4 and 5 are outlines on purpose: their parsers cannot be specified before Task 1 records real responses.
- **Open risk:** the yield of Philippine-eligible internships from feeds may be low. The gate in Task 1 exists so we do not build sources that add noise.
