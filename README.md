<p align="center">
  <img src="branding/logo/stacked.svg" alt="Job Goblin" width="150">
</p>

<h1 align="center">Job Goblin</h1>

<p align="center"><b>Hunts the listings. You click Submit.</b></p>

<p align="center">
  A local, single-user tool that scrapes tech jobs and internships, scores every one against your resume
  with an AI model, and prepares the application for you to review. It never presses Submit.
</p>

<p align="center">
  <a href="https://tways-study.github.io/job-goblin/"><b>Landing page</b></a> ·
  <a href="https://tways-study.github.io/job-goblin/film/"><b>Scroll film</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#the-rules-it-ships-with">Rules</a>
</p>

<p align="center">
  <img alt="Python 3.12+" src="https://img.shields.io/badge/python-3.12%2B-b6ff3c?labelColor=0a0e0a">
  <img alt="Tests" src="https://img.shields.io/badge/tests-115%20passing-b6ff3c?labelColor=0a0e0a">
  <img alt="Local only" src="https://img.shields.io/badge/runs-127.0.0.1%20only-b6ff3c?labelColor=0a0e0a">
  <img alt="Never auto-submits" src="https://img.shields.io/badge/auto--submit-never-b6ff3c?labelColor=0a0e0a">
</p>

<p align="center">
  <img src="docs/img/landing-hero.png" alt="The Job Goblin landing page: the promise next to a ledger of today's best matches" width="900">
</p>

> The package and command are `job-goblin`; Python code imports it as `job_goblin`.
> The screenshots in this README come from the landing page and use made-up sample listings.

---

## Why I built this

I'm a student trying to land an internship and an entry-level job, and the search itself became the
hard part. Every job board has its own application form. "Entry level" postings ask for years of
experience. I could never tell which listings were worth an hour of effort, so most days I applied
blind and heard nothing back.

So I automated the grind. Job Goblin collects openings from many boards in one place, **scores each one
from 0 to 100 against my resume** (with the reasons it fits and the skills I'm missing), and then fills
in the application form for the ones I choose. It stops before the Submit button: I review every
application and send it myself.

## What it does

| Step | What happens | Where |
|---|---|---|
| **Hunt** | Scrapes Indeed PH, Glassdoor, JobStreet PH, Kalibrr, RemoteOK and public Greenhouse, Lever, Ashby and Workable boards. Every job gets a trust badge (verified, listed or unverified source) and a list of red flags such as fee requests or messaging-app-only contact; flagged jobs stay visible, skip AI scoring, and ask for confirmation before the form filler runs. Each source fails on its own, and duplicates are merged by company, title and location. | `job-goblin scrape` |
| **Score** | A free keyword prefilter drops the obvious misses, then the model scores only the top N: 0 to 100 with reasons and skill gaps. | `job-goblin score` |
| **Understand** | Four match bars per job (skills, pay, culture, location), plus market insights: which skills the listings ask for and which you lack. | Jobs drawer, Insights |
| **Apply** | Writes the cover letter and screening answers, then fills Greenhouse, Lever and Ashby forms in a real browser and **stops for you**. | `job-goblin apply <id>` |
| **Track** | A six-stage pipeline from saved to offer, with notes and dates. | Pipeline |
| **Reach out** | Drafts a call script, voicemail, email and follow-up from your resume. It never contacts or looks anyone up. | Outreach |

<p align="center">
  <img src="docs/img/landing-score.png" alt="108 listings collapsed to 5 strong matches" width="900">
</p>

<p align="center"><sub>108 listings scored against a resume, collapsed to the 5 that fit.</sub></p>

## The rules it ships with

These are product rules, not settings.

- **Never auto-submits.** `apply/filler.py` only fills fields and uploads files. It clicks no buttons.
- **Outreach never contacts or looks up anyone.** It drafts text and logs what you did. You type contact details in by hand.
- **No LinkedIn scraping.** A site that refuses automated access (robots.txt or its terms) is skipped, with no workaround.
- **Suspicious postings are flagged, not hidden.** Every job gets a source trust tier and red flags. A hard flag (fee request, messaging-app-only contact, bank or PIN request, URL shortener) keeps it out of AI scoring and puts a confirmation in front of the form filler. You can dismiss any flag.
- **Everything personal stays on your machine** in `data/` (gitignored). `config.yaml` holds nothing personal.
- **The app binds to `127.0.0.1` only**, and rejects requests with a foreign Host or Origin header.
- **Scraped text is treated as untrusted.** It is rendered as plain text, never as HTML, and links are checked before they are opened.

<p align="center">
  <img src="docs/img/landing-apply.png" alt="A sample application form filled in, with the pointer stopped at Submit" width="900">
</p>

<p align="center"><sub>The form is filled. The pointer stops at Submit. The last click is yours.</sub></p>

## Quick start

You need Python 3.12 or newer and an API key for one AI provider.

```bash
git clone https://github.com/Tways-study/job-goblin.git
cd job-goblin

python3 -m venv .venv            # or: uv venv .venv
source .venv/bin/activate
pip install -r requirements.txt  # includes the package itself (-e .)
playwright install chromium

cp .env.example .env             # then add your key (see below)
mkdir -p data && cp /path/to/your_resume.pdf data/resume.pdf

job-goblin gui                   # opens http://127.0.0.1:8765
```

The built frontend is committed in `job_goblin/web/`, so running the app needs no Node.

### AI provider

| Provider | `.env` settings | Default model |
|---|---|---|
| Claude (default) | `ANTHROPIC_API_KEY=` | `claude-sonnet-5-5` |
| Meta Model API | `JOB_GOBLIN_PROVIDER=meta` and `MODEL_API_KEY=` | `muse-spark-1.3` |
| Google Gemini | `JOB_GOBLIN_PROVIDER=gemini` and `GEMINI_API_KEY=` (key starts with `AIza`) | `gemini-3.5-flash-lite` |

- `.env.example` starts on Meta. To use Claude, set `JOB_GOBLIN_PROVIDER=anthropic` or remove the line.
- Saving a key in the app's Profile screen also switches to that provider.
- `JOB_GOBLIN_MODEL` overrides the model. `muse-spark-1.3-contributor` costs much less but lets Meta train on what you send.
- Your resume text, job text and outreach details are sent to the active provider. Gemini's free tier needs no billing, but Google may use what you send to improve its products, including your resume, and the free tier is rate-limited. Cost shows as $0 for Gemini.
- Cost control: the keyword prefilter runs before any AI call, skills are cached per job, the system prompt and profile are prompt-cached, and every call is written to a usage log you can read in the app.

### Tell it what you want

Edit `config.yaml`: target roles, keywords, excluded titles, enabled sources, the company board slugs
for Greenhouse, Lever and Ashby, and how many jobs go to the model per run (`scoring.prefilter_top_n`).
Pay and location preferences are set in the app under Profile, then What you want, and saved to
`data/preferences.json`.

### First manual login (JobStreet and Kalibrr)

```bash
job-goblin login jobstreet     # opens the automation browser; log in, then close it
job-goblin login kalibrr
```

The session lives in `data/browser_profile` (gitignored). JobStreet blocks plain HTTP and may still
block headless access. If it does, that source logs a warning and the run continues.

## Using it

### In the app

`job-goblin gui` starts a local web app (FastAPI plus a React frontend) at `http://127.0.0.1:8765`.

| Screen | What it's for |
|---|---|
| **Today** | The funnel (collected, scored, worth your time, in motion) and the best matches right now. |
| **Jobs** | Every listing with its score. `j`/`k` to move, `Enter` to open the drawer, `s` to save, `/` to search. |
| **Pipeline** | Applications by stage. Drag a card, or use the select on touch devices. |
| **Insights** | Skill demand across every listing against what your resume has. |
| **Outreach** | People you chose to contact, drafts, a log of what you did, and follow-ups that come due. |
| **Profile** | Upload a resume, paste an API key (saved to `.env`), and edit your search (saved to `config.yaml`, with the previous copy kept as `config.yaml.bak`). |

Each job's drawer shows four match bars. Skills and culture are rated by the AI when a job is scored
(rescore older ones with `job-goblin score --rescore`). Pay and location are compared with your
preferences. Pay shows "Can't compare" when the pay period is unknown or the currency differs, and
nothing is converted.

Options: `--no-open` starts the server without opening a browser, and `--port 9000` uses another port.

### From the command line

```bash
job-goblin scrape --limit 20      # fetch, dedupe, store in data/jobs.db
job-goblin scrape --source kalibrr --verbose
job-goblin score                  # keyword prefilter, then the model scores the top N
job-goblin insights               # skill extraction, demand and gap, AI summary
job-goblin apply <job_id>         # opens the browser, fills the form, STOPS for you to submit
                                  # (add --confirm-flagged if the job has red flags)
job-goblin recheck                # re-run the trust checks on every stored job
job-goblin schedule               # optional daily scrape
job-goblin gui                    # the app
```

`score`, `insights` and `apply` need the active provider's key and `data/resume.pdf`. Without them
they exit with a clear message.

### Outreach

Many internships are filled before they are posted, so the Outreach screen helps you reach people
directly. You add a recruiter, hiring manager or engineer (name, role, and the email and phone you
found yourself), optionally linked to a job. The model drafts a call script, voicemail, email,
LinkedIn note and follow-up from your resume. You log each call or email, and the app sets a
follow-up date and puts due follow-ups on Today.

The app never dials, emails or messages anyone, and it does not look up people. Contact details stay
in the local database (`data/jobs.db`). Use business numbers and addresses people publish for work,
and respect "no" and any do-not-call rules where you live.

## How it works

```
 sources/*  ──▶  pipeline.run_scrape  ──▶  db.upsert_jobs (dedupe)  ──▶  jobs.db
 (one class                                                                │
  per board)                    profile.py  ◀── data/resume.pdf            ▼
                                   │                              matching.py
                                   ▼                     free prefilter → top N → model
                              profile.json                                 │
                                                                           ▼
        cli.py (Typer)  ◀──┐                                    fit.py · insights.py
        server.py (FastAPI)◀┴── two thin front ends             apply/tailor · tracker · filler
```

- **Sources** each subclass `Source` and return normalized job objects. Parsing is in pure `parse_*` functions tested against saved fixtures, and fetching goes through one polite client (delay, retries, user agent, robots.txt for HTML scrapers).
- **Scoring** uses one prefilter then one model call per job through `llm.call_json`, which works across Claude, Meta and Gemini with structured output.
- **The CLI and the app are thin front ends** over the same modules, so anything you can click you can also script.
- **Storage** is SQLite via SQLModel (`data/jobs.db`). There are no migrations: new job columns are added in `db._migrate`.

Adding a source takes four things: the class, an entry in `pipeline.REGISTRY`, a toggle under
`sources:` in `config.yaml`, and a label in `frontend/src/lib/constants.ts` (then rebuild the frontend).

## Design

The app and both web pages share one look, **Goblin Terminal**: a near-black green ground, one
acid-lime accent used as a fill, Geist Mono for headlines and numbers, and a ten-cell block gauge for
scores. The system is written down in [`DESIGN.md`](DESIGN.md) and the product principles are in
[`PRODUCT.md`](PRODUCT.md).

<p align="center">
  <a href="https://tways-study.github.io/job-goblin/film/">
    <img src="docs/img/film-hoard.png" alt="The scroll film: a camera drifting down a burrow past floating job listings" width="900">
  </a>
</p>

<p align="center"><sub>The <a href="https://tways-study.github.io/job-goblin/film/">scroll film</a> drops down a goblin's burrow, from the hunt to the scored hoard to the form it won't submit.</sub></p>

Both pages carry the 30-second reel: on the [landing page](https://tways-study.github.io/job-goblin/) it sits under the hero, and in the film it plays on a monitor at the bench. It starts muted and only plays while on screen; the button turns the sound on. The web copy in `site/media/` is a 3 MB encode of the 372 MB master.

The landing page and the film live in [`site/`](site) and deploy to GitHub Pages on every push that
touches that folder. They use the MIT-licensed [scroll-craft](https://github.com/nateherkai/scroll-craft)
engine (vendored in `site/vendor/`, license included), and every listing on them is made up.

## Development

```bash
pytest                              # 115 tests; no network or API key needed
pytest tests/test_sources.py        # one file

cd frontend
npm install
npm run dev                         # Vite on :5173, proxies /api to 127.0.0.1:8765
npm run build                       # type-checks, then builds into ../job_goblin/web
```

The build output in `job_goblin/web/` is committed, so rebuild after any change in `frontend/`.
There is no linter or formatter configured. [`CLAUDE.md`](CLAUDE.md) has the full architecture notes
for anyone (or any agent) working in the code.

```
job_goblin/        backend: sources, pipeline, matching, fit, insights, apply, server, cli
frontend/          React 19, TypeScript, Tailwind v4, GSAP (built into job_goblin/web)
site/              landing page and scroll film (GitHub Pages)
tests/             pytest, with saved fixtures for every source parser
branding/          logo sources and exports
docs/              README images
data/              YOUR resume, database and sessions (gitignored)
```

## What is next

A draft plan for remote and global internship programs is in `docs/superpowers/plans/2026-12-21-remote-global-internship-programs.md`. Release notes are in `CHANGELOG.md`.

## Limits worth knowing

- It was built and tested on Python 3.15 and needs 3.12 or newer.
- Auto-filling covers Greenhouse, Lever and Ashby. Other forms you fill in yourself, with the cover letter ready to paste.
- JobStreet blocks plain HTTP and can block headless browsers too, in which case that source is skipped for the run.
- The trust checks are plain rules, not a guarantee. They catch the common scam wording and obvious mismatches. A posting with no flags is not proven safe, and a flag is a reason to look closer, not proof. Check the company yourself before you apply.
- A job score is an opinion from a language model reading one resume and one listing. Treat it as a way to decide where to look first, not as a verdict.

---

<p align="center"><sub>Made by a student in the Philippines, for the internship hunt. Job Goblin hunts the listings. You click Submit.</sub></p>
