# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/). Versions follow `pyproject.toml`.

## [0.2.0] - 2026-12-21

### Added
- **Trust checks on every job.** A source trust tier (verified, listed, unverified) and red flags from deterministic rules in `job_goblin/legitimacy.py`. Hard flags: fee or deposit request, messaging-app-only contact, bank or PIN request, URL shortener. Soft flags: free-mail contact, ID-copy request, generic company name, implausible intern pay, mismatched link domain, non-HTTPS link, thin text, repost across companies. Thresholds live under `legitimacy:` in `config.yaml`.
- **Flag handling.** A hard flag keeps a job out of AI scoring. Applying to a flagged job needs `--confirm-flagged` on the CLI or a confirmation in the GUI. A flag can be dismissed per job and stays dismissed across scrapes.
- **GUI.** Trust badge and red-flag badge on each job, a trust-tier filter, a "Hide flagged" toggle, a flags box in the job drawer with Dismiss, and an inline confirm before the form filler.
- **`job-goblin recheck`** re-runs the trust checks on every stored job. A scrape does this automatically at the end.
- **Workable boards** as a source, with three Metro Manila employers seeded under `ats_boards.workable`.
- `GLOSSARY.md` (project vocabulary), `docs/sources-recon.md` (which sources were checked and why some were skipped), and implementation plans under `docs/superpowers/plans/`.
- A draft plan for remote and global internship programs.

### Changed
- **What counts as an internship.** Practicum, co-op, apprenticeship and work immersion now count. Management-trainee and graduate programs no longer do.
- New `job` columns `trust_tier`, `red_flags` and `flags_dismissed` are added to an existing `data/jobs.db` automatically; every row is kept.

### Skipped on purpose
- PhilJobNet and DICT refuse automated clients, and SmartRecruiters' API disallows crawlers in robots.txt. They are not scraped, and there is no workaround. See `docs/sources-recon.md`.

### Known gaps
- University OJT portals are not covered yet (each school needs its own parser).
- Minor items from the final review are deferred: the stale-drawer 409 message, a per-flag `aria-label` on Dismiss, focus handling for the confirm panel, and skill extraction still sending hard-flagged jobs to the model.

## [0.1.0] - 2026-12-01 to 2026-12-06

First working version, as built over six days.

- Scraper, scoring and application pipeline for Indeed PH, Glassdoor, JobStreet PH, Kalibrr, RemoteOK and public Greenhouse, Lever and Ashby boards.
- AI providers: Claude, Meta Model API and Gemini.
- Match breakdown bars (skills, pay, culture, location) in the job panel.
- The React, Tailwind and GSAP app ("Goblin Terminal"), the logo kit, a landing page on GitHub Pages, a scroll-driven film page and a 30-second motion reel.
- README, `CLAUDE.md` and design documentation.
