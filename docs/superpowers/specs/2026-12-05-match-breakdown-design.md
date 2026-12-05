# Match breakdown bars: design

## Intent
Show, in each job's detail panel, why a job matches: four rated bars like the reference screenshot, each expandable to a short reason. A bar must never look confident when the data is missing.

## Approaches
- **A. Mixed (chosen by the user):** AI rates Skills and Culture in the existing scoring request; rules rate Pay and Location. Consistent, and preference changes update for free. More code; pay can be uncomparable.
- **B. AI rates all four:** less code, better with messy pay text; can guess, and preference changes need paid rescoring.

## Goals / non-goals
- Goals: four bars in the drawer; preferences editable under Profile; honest "unknown" states.
- Non-goals: company rating, bars on job cards, changing the overall score, currency conversion, the Streamlit dashboard.

## Ratings
Excellent (full bar), Good (3/4), Fair (1/2), Limited (1/4). Unknown states have an empty bar and plain text.

| Bar | Source | Unknown states |
|---|---|---|
| Skills & experience | AI, during scoring | Not scored yet |
| Compensation | rules | Not listed; Set your target pay; Can't compare |
| Wellbeing & culture | AI, from posting text only | Not scored yet; Not mentioned |
| Location & work setting | rules | Set your preference |

Pay and location show even for unscored jobs.

## Preferences
Target monthly pay and currency (PHP or USD), accepted work settings (remote, hybrid, on-site), preferred cities. Stored in `data/preferences.json` (gitignored; `config.yaml` is committed and must hold nothing personal).

## Compensation rules
- Convert to monthly: yearly / 12, weekly x 52 / 12, daily x 22, hourly x 8 x 22.
- Excellent: the minimum meets the target. Good: the maximum meets it. Fair: the maximum is at least 80% of it. Limited: below that.
- Only a minimum, below target: Can't compare.
- Unknown pay period or different currency: Can't compare, with the listed figures in the reason.

## Pay period
New `salary_period` field on jobs.
- Indeed/Glassdoor: from python-jobspy's `interval`.
- Kalibrr: from the listing's `salary_interval` (confirmed live; every sampled figure was `month`, which is what the backfill of saved rows uses).
- RemoteOK: yearly. The feed has no period field, so this stays an assumption.
- Already-saved jobs: fill RemoteOK and Kalibrr by source; Indeed ones fill in when a later search finds them again.
- Never guess a period from the size of the number.

## Location rules
Setting: remote if the job is flagged remote; hybrid if the title or location says so; otherwise on-site.
- Excellent: accepted setting, and either remote or in a preferred city.
- Fair: preferred city but a setting not accepted, or accepted setting with no city preference given.
- Limited: everything else.
- The reason says what the posting lists; rules cannot detect limits such as "remote, US only".

## Scoring change
The scoring request also returns `skills` and `culture`, each a rating plus a one-sentence reason (culture may be `not_mentioned`). Stored in a new `match_breakdown` JSON field. Jobs scored earlier show "Not scored yet" for those two until rescored.

## Constraints
- No migration tool: add the two new columns to an existing `data/jobs.db` at startup without losing rows.
- Works on both Meta and Claude.
- Scraped and AI text is untrusted: render with `textContent`.
- Bars must be keyboard-operable and readable without colour (the word carries the rating).

## Left to the builder
Module layout, exact styling within the existing design tokens, reason wording.
