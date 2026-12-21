# Source recon (2026-12-21)

Checked read-only with a plain `curl` and the project's polite user agent. Rule from the grilling session: a site that disallows automated access is skipped, with no workaround.

| Candidate | Evidence | Verdict |
|---|---|---|
| PhilJobNet (DOLE) | `philjobnet.gov.ph/robots.txt` returns HTTP 403 ("Web App - Unavailable"); `www.` host does not resolve. Automated clients are refused. | **skip** |
| DICT | `dict.gov.ph/robots.txt` returns HTTP 403 from a Cloudflare "Attention Required" challenge. | **skip** |
| DOST | `dost.gov.ph/robots.txt` allows `/` (Joomla default disallows only admin paths), but the site is a news portal with no job or internship feed. | **skip** (nothing to fetch) |
| SmartRecruiters | `api.smartrecruiters.com/robots.txt`: `User-agent: *` / `Disallow: /` (only LinkedInBot is allowed under `/v1/companies/`). | **skip** |
| Workable boards | `apply.workable.com/robots.txt`: `User-agent: *`, empty `Disallow:` (everything allowed; content signal `search=yes`). The public widget endpoint `https://apply.workable.com/api/v1/widget/accounts/{slug}?details=true` returned JSON for two live boards (77 and 139 jobs). The terms page (`workable.com/terms`) has no mention of scraping, crawling or automated access. | **go** |
| University OJT portals | Not evaluated: each school has its own page layout and no shared feed. Needs your decision on which schools to cover. | **needs-user-decision** |
| Remote and global programs (MLH, GSoC, GitHub lists) | Deferred to a follow-up plan. | later |

Workable board slugs seeded in `config.yaml` (employers with Metro Manila postings found through search): `twoconnect-careers`, `isupport-worldwide`, `octal-philippines-inc-4`. Staffing and recruitment agency boards (hunt-st, tasq-work, manilarecruitment) are left out on purpose: they post on behalf of unnamed clients.

Fixture: `tests/fixtures/workable.json` is a trimmed real response (descriptions cut to 500 characters) plus one hand-made minimal job.
