from __future__ import annotations

import logging
import subprocess
import sys
from typing import Optional

import typer

from . import config, db

app = typer.Typer(help="Job Goblin: job & internship automation. Review-then-submit; never auto-submits.",
                  no_args_is_help=True)


def _setup(verbose: bool = False) -> None:
    logging.basicConfig(level=logging.INFO if verbose else logging.WARNING,
                        format="%(levelname)s %(name)s: %(message)s")


def _fail(e: Exception) -> None:
    typer.secho(f"Error: {e}", fg=typer.colors.RED, err=True)
    raise typer.Exit(1)


@app.command()
def scrape(limit: Optional[int] = typer.Option(None, help="Max jobs per source"),
           source: Optional[list[str]] = typer.Option(None, help="Only these sources (repeatable)"),
           verbose: bool = False):
    """Fetch jobs from all enabled sources, dedupe and store them."""
    _setup(verbose)
    from .pipeline import run_scrape
    try:
        res = run_scrape(limit=limit, only=source)
    except config.ConfigError as e:
        _fail(e)
    for r in res.sources:
        if r.error:
            typer.secho(f"  FAIL  {r.name:10s} {r.error[:200]}", fg=typer.colors.RED)
        else:
            typer.secho(f"  ok    {r.name:10s} fetched={r.fetched} new={r.new}", fg=typer.colors.GREEN)
    with db.session() as s:
        from sqlmodel import func, select
        from .models import Job
        typer.echo(f"Database now holds {s.exec(select(func.count()).select_from(Job)).one()} jobs ({config.DB_PATH}).")


@app.command()
def score(top: Optional[int] = typer.Option(None, help="Max jobs to send to the AI model"),
          rescore: bool = False, verbose: bool = False):
    """Prefilter new jobs by keywords, then have the AI model score the top N against your resume."""
    _setup(verbose)
    from .matching import score_new_jobs
    from .profile import load_profile
    try:
        config.require_api_key()
        profile = load_profile()
        with db.session() as s:
            n = score_new_jobs(s, profile, config.load_config(), top, rescore)
        typer.echo(f"Scored {n} jobs.")
    except config.ConfigError as e:
        _fail(e)


@app.command()
def insights(days: int = 30, verbose: bool = False):
    """Extract skills, compute market demand vs your skills, and write an AI summary."""
    _setup(verbose)
    from .insights import run_insights
    from .profile import load_profile
    try:
        config.require_api_key()
        profile = load_profile()
        with db.session() as s:
            report = run_insights(s, profile, days)
    except config.ConfigError as e:
        _fail(e)
    for region, d in report["regions"].items():
        typer.echo(f"\n[{region}] {d['total_jobs']} jobs with extracted skills")
        for row in d["gap"][:10]:
            typer.echo(f"  {'have' if row['have'] else 'MISSING':8s}{row['skill']:24s}{row['pct']}%")
    typer.echo("\n" + report["summary"])


@app.command()
def apply(job_id: int, headless: bool = False, verbose: bool = False,
          confirm_flagged: bool = typer.Option(False, "--confirm-flagged",
                                               help="Go ahead even though the job has red flags")):
    """Open the job in your browser profile, fill the form, and STOP for you to review and submit."""
    _setup(verbose)
    from .apply import filler, tailor, tracker
    from .models import Job
    from .profile import load_profile
    with db.session() as s:
        job = s.get(Job, job_id)
        if not job:
            _fail(RuntimeError(f"No job with id {job_id}. Run `job-goblin scrape` first."))
        flags = job.active_flags()
        if flags and not confirm_flagged:
            why = "; ".join(f["reason"] for f in flags)
            _fail(RuntimeError(f"This job has red flags: {why} Re-run with --confirm-flagged to continue."))
        try:
            profile = load_profile()
            app_row = tracker.get_or_create(s, job_id)
            if not app_row.cover_letter:
                config.require_api_key()
                letter, answers = tailor.prepare(job, profile)
                app_row = tracker.save_materials(s, job_id, letter, answers)
            filler.open_and_fill(job, profile, app_row.cover_letter, headless=headless)
        except config.ConfigError as e:
            _fail(e)
        typer.echo("If you submitted, mark it in the dashboard Tracker tab.")


@app.command()
def recheck(verbose: bool = False):
    """Re-run the legitimacy checks (trust tier and red flags) on every stored job."""
    _setup(verbose)
    with db.session() as s:
        n = db.recheck_jobs(s, config.load_config())
    typer.echo(f"Rechecked jobs: {n} changed.")


@app.command()
def login(site: str = typer.Argument("jobstreet", help="jobstreet | kalibrr")):
    """Open the persistent automation browser so you can log in once manually."""
    from playwright.sync_api import sync_playwright
    urls = {"jobstreet": "https://ph.jobstreet.com/", "kalibrr": "https://www.kalibrr.com/"}
    if site not in urls:
        _fail(RuntimeError(f"unknown site {site}; choose from {list(urls)}"))
    prof = config.ROOT / (config.load_config().get("browser") or {}).get("profile_dir", "data/browser_profile")
    prof.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        ctx = pw.chromium.launch_persistent_context(str(prof), headless=False)
        (ctx.pages[0] if ctx.pages else ctx.new_page()).goto(urls[site])
        typer.echo("Log in in the browser window, then close it. Your session is saved.")
        ctx.wait_for_event("close", timeout=0)


@app.command()
def schedule(hour: int = 8, minute: int = 0):
    """Run a blocking daily scrape scheduler."""
    _setup(True)
    from .scheduler import run_daily
    run_daily(hour, minute)


@app.command()
def gui(port: int = 8765, no_open: bool = typer.Option(False, "--no-open", help="Don't open the browser")):
    """Launch the local web app (http://127.0.0.1:8765). Everything stays on this computer."""
    import threading
    import webbrowser

    import uvicorn
    url = f"http://127.0.0.1:{port}"
    if not no_open:
        threading.Timer(1.2, lambda: webbrowser.open(url)).start()
    typer.echo(f"Job Goblin is running at {url}  (Ctrl+C to stop)")
    uvicorn.run("job_goblin.server:app", host="127.0.0.1", port=port, log_level="warning")


@app.command()
def dashboard(port: int = 8501, headless: bool = False):
    """Launch the Streamlit dashboard."""
    script = config.ROOT / "app" / "dashboard.py"
    cmd = [sys.executable, "-m", "streamlit", "run", str(script), "--server.port", str(port)]
    if headless:
        cmd += ["--server.headless", "true"]
    raise typer.Exit(subprocess.call(cmd))


if __name__ == "__main__":
    app()
