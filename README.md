# Job Goblin

> Hunts the listings. You click Submit.

*(The package and command are called `job-goblin`; Python code imports it as `job_goblin`.)*

## Why I built this

I'm a student trying to land an internship and an entry-level job, and the search itself became the
hard part. Every job board has its own application form. "Entry level" postings ask for years of
experience. I could never tell which listings were worth an hour of effort, so most days I applied
blind and heard nothing back.

So I automated the grind. This tool collects openings from many boards in one place, **scores each
one from 0 to 100 against my resume** (with the reasons it fits and the skills I'm missing), and
then fills in the application form for the ones I choose. It stops before the Submit button: I
review every application and send it myself. The funnel on the app's Today screen shows the search
as it happens: roles collected, scored, worth my time, and in motion.

## What it does

Finds tech jobs/internships (Philippines first, then remote/global), scores them against your resume with
an AI model (Claude or Meta, see Setup), shows market skill insights, and prepares applications in a
**review-then-submit** flow. The code never clicks Submit; you do. No LinkedIn.

Sources: Indeed PH + Glassdoor (python-jobspy), JobStreet PH, Kalibrr, RemoteOK,
Greenhouse/Lever/Ashby public boards. Each source fails independently.

## Setup
Python note: built and tested on Python 3.15 (all dependencies installed fine). Needs 3.12+.

```bash
python3 -m venv .venv          # or: uv venv .venv
source .venv/bin/activate
pip install -r requirements.txt   # (uv pip install -r requirements.txt)
playwright install chromium
cp .env.example .env           # add your AI key (below)
mkdir -p data && cp /path/to/your_resume.pdf data/resume.pdf
```

### AI provider

| Provider | `.env` settings | Default model |
|---|---|---|
| Claude (default) | `ANTHROPIC_API_KEY=` | `claude-sonnet-5-5` |
| Meta Model API | `JOB_GOBLIN_PROVIDER=meta` and `MODEL_API_KEY=` | `muse-spark-1.3` |
| Google Gemini | `JOB_GOBLIN_PROVIDER=gemini` and `GEMINI_API_KEY=` (key starts with `AIza`) | `gemini-3.5-flash-lite` |

`.env.example` starts on Meta; to use Claude, set `JOB_GOBLIN_PROVIDER=anthropic` (or remove the line).
Saving a key in the app's Profile screen also switches to that provider. Your resume text, job
text and outreach details are sent to the active provider. `JOB_GOBLIN_MODEL` overrides the model;
`muse-spark-1.3-contributor` costs much less but lets Meta train on what you send.
Gemini's free tier needs no billing, but Google may use what you send to improve its products, including your
resume, and the free tier is rate-limited. Cost shows as $0 for Gemini.

Edit `config.yaml`: target roles, keywords, excluded titles, enabled sources, ATS board slugs, top-N for scoring.

### First manual login (JobStreet / Kalibrr)
```bash
job-goblin login jobstreet     # opens the automation browser; log in, then close it
job-goblin login kalibrr
```
The session lives in `data/browser_profile` (gitignored). JobStreet blocks plain HTTP and may still
block headless access; if so the source logs a warning and the run continues.

## Run the app

Every time you want to use it (after the one-time setup above):

```bash
cd /path/to/job-goblin
source .venv/bin/activate     # makes the job-goblin command available
job-goblin gui                # starts the app at http://127.0.0.1:8765 and opens your browser
```

- Stop it with `Ctrl+C` in the terminal.
- `job-goblin gui --no-open` starts the server without opening a browser window.
- `job-goblin gui --port 9000` uses another port if 8765 is busy.
- If you see `command not found: job-goblin`, the virtual environment isn't active. Run the `source` line again.
- If scoring or insights fail with a key error, check `.env`: the provider in `JOB_GOBLIN_PROVIDER` must match the key you filled in.

## Usage
```bash
job-goblin scrape --limit 20      # fetch, dedupe, store in data/jobs.db
job-goblin score                  # keyword prefilter, then the model scores the top N
job-goblin insights               # skill extraction + demand/gap + AI summary
job-goblin apply <job_id>         # opens browser, fills Greenhouse/Lever/Ashby, STOPS for you to submit
job-goblin gui                    # the app: opens http://127.0.0.1:8765 (Today, Jobs, Pipeline, Insights, Profile)
job-goblin dashboard              # older Streamlit UI, kept for reference
job-goblin schedule               # optional daily scrape
pytest                        # tests (AI calls mocked)
```
Score/insights/apply need an API key for the active provider and `data/resume.pdf`; otherwise they exit with a clear message.
Cost: prefilter before any AI call, per-job skill caching, prompt caching on system prompt + profile, usage log in the Settings tab.


## The GUI

Each job's panel has four match bars. Skills and culture are rated by the AI when a job is scored
(rescore older ones with `job-goblin score --rescore`). Pay and location are compared with what you
set under Profile → What you want, saved in `data/preferences.json`. Pay shows "Can't compare" when
the pay period is unknown or the currency differs; nothing is converted.

`job-goblin gui` starts a local web app (FastAPI + a plain HTML/CSS/JS frontend, no build step) bound to
127.0.0.1 only. Everything you can do in the CLI is there: find jobs, score them, read the market
insights, prepare a cover letter, and open the review-then-submit browser. You can also upload your
resume, paste your API key (saved to `.env`), and edit your search (saved to `config.yaml`, previous
copy kept as `config.yaml.bak`) from the Profile screen. It follows your system light/dark setting.
The app never submits an application; the form filler stops before the Submit button.

### Outreach (cold calling)

Applying online is only half the job; many internships are filled before they are posted. The
**Outreach** screen helps you reach people directly. You add a recruiter, hiring manager or engineer
(name, role, email and phone you found yourself), optionally linked to a job. The model then drafts a
call script, a voicemail, an email, a LinkedIn note and a follow-up message from your resume. You
log each call or email, and the app sets a follow-up date and puts due follow-ups on Today.

The app never dials, emails or messages anyone, and it does not look up people. Contact details are
typed in by you and stay in the local database (`data/jobs.db`). Use business numbers and addresses
people publish for work, and respect "no" and any do-not-call rules where you live.
