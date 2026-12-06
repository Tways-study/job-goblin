# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A student in the Philippines hunting for a tech internship or entry-level role. They use the app daily on a laptop to triage newly scraped jobs, and also show it to recruiters and interviewers as a portfolio project.

## Product Purpose

Collects openings from many boards, scores each 0–100 against the user's resume with reasons and skill gaps, then prepares applications (cover letter, screening answers, form fill) and drafts outreach. Success: less time applying blind, with effort spent only on roles that fit.

## Positioning

A personal, local agent that does the grind but never presses Submit: every application and every call is the user's.

## Operating Context

Local single-user app at 127.0.0.1: a FastAPI backend plus a React, Tailwind and GSAP frontend built by Vite into `job_goblin/web/`. Daily loop: Find new jobs → Score matches → triage the ranked list → open a job → Prepare application → Fill form in browser → user submits → pipeline stages → outreach follow-ups.

## Capabilities and Constraints

- Sources: company boards (Greenhouse/Lever/Ashby), RemoteOK, Indeed/Glassdoor, Kalibrr, JobStreet. Each fails independently.
- Never auto-submits. Outreach never contacts or looks anyone up; contact details are typed in by hand. No LinkedIn scraping.
- Personal data stays local in `data/`. The GUI binds to 127.0.0.1 only.
- AI provider is Claude, Meta or Gemini, switchable.
- Scraped text is untrusted and is rendered only as text.
- Frontend stack: React + Tailwind v4 + GSAP (ScrollSmoother), source in `frontend/`, built output committed to `job_goblin/web/`.
- Application stages: saved, prepared, applied, interview, offer, rejected. There is no dismiss/hide state.

## Brand Commitments

- Name "Job Goblin", tagline "Hunts the listings. You click Submit.", and the Peek goblin mark (`branding/logo/`) are kept. The rest of the visual identity is open.
- Voice: first-person, honest, plain.
- The user asked for big editorial type, a playful character, and full-page smooth scrolling.

## Evidence on Hand

Real scraped jobs in `data/jobs.db`, and the user's own story copy (the "Why this exists" text). No testimonials, users or metrics beyond the user's own funnel, and none may be invented.

## Product Principles

1. Triage speed beats decoration on daily screens.
2. The user stays in control: the app prepares, the user acts.
3. Show the reasons behind every score.
4. Personality lives in words, type, motion and the goblin, not in chrome.
