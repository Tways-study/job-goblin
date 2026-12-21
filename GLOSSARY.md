# Job Goblin

A local, single-user tool that finds tech jobs and internships (Philippines first, then remote), judges how well they fit one person's resume, and prepares applications for that person to review and submit.

## Language

### Finding work

**Job**:
One normalized opening from a Source, deduplicated by company, title and location. Covers internships and full-time roles alike.
_Avoid_: Listing, posting, vacancy

**Source**:
A place Jobs are collected from, such as a company's own careers board, a government portal or a job board.
_Avoid_: Scraper, provider, site

**Internship**:
A fixed-term, learner-oriented Job for students or fresh graduates. Includes OJT, practicum, co-op and apprenticeship.
_Avoid_: Trainee role, entry-level (a different thing)

**Entry-level role**:
A full-time Job aimed at fresh graduates, such as a management-trainee or graduate program. Not an Internship.
_Avoid_: Junior internship

### Trust

**Source trust tier**:
How far a Source can be believed by origin alone: **verified** (the company's own board, or a government or university program), **listed** (a moderated major board), or **unverified** (an aggregator or repost).
_Avoid_: Reputation, reliability score

**Red flag**:
A signal on one Job that it may be a scam. A **hard** red flag (a fee or deposit request, contact only through a messaging app) blocks AI scoring. A **soft** red flag (free-mail contact address, a request for an ID copy up front, no named company, implausible pay for an intern, apply link on an unrelated domain) only warns.
_Avoid_: Warning, risk score

**Flagged Job**:
A Job with at least one Red flag. It stays visible with its reasons shown, and the form filler asks for explicit confirmation before running on it.
_Avoid_: Blocked job, hidden job, rejected job

### Applying

**Application**:
The user's own record of pursuing one Job: status, cover letter, screening answers and notes. It is never submitted by the tool.
_Avoid_: Submission

**Outreach**:
A drafted message to a person about work, with a log of what the user did. The user types in contact details; the tool never looks anyone up.
_Avoid_: Cold email, networking
