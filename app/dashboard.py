"""Local Streamlit dashboard: Jobs, Job detail, Tracker, Insights, Settings."""
from __future__ import annotations

import json
import subprocess
import sys

import pandas as pd
import plotly.express as px
import streamlit as st
from sqlmodel import select

from job_goblin import config, db
from job_goblin.apply import tracker
from job_goblin.models import APPLICATION_STATUSES, Application, Job, UsageLog

st.set_page_config(page_title="Job Goblin", layout="wide")
st.title("Job Goblin")
st.caption("Review-then-submit: this tool never presses Submit for you.")

tab_jobs, tab_detail, tab_tracker, tab_insights, tab_settings = st.tabs(
    ["Jobs", "Job detail", "Tracker", "Insights", "Settings"])


def load_jobs() -> pd.DataFrame:
    with db.session() as s:
        rows = s.exec(select(Job)).all()
    return pd.DataFrame([{
        "id": j.id, "score": j.score, "title": j.title, "company": j.company, "location": j.location,
        "region": j.region, "source": j.source, "internship": j.is_internship, "url": j.url,
        "first_seen": j.first_seen} for j in rows])


with tab_jobs:
    df = load_jobs()
    if df.empty:
        st.info("No jobs yet. Run `job-goblin scrape` in a terminal, then refresh.")
    else:
        c1, c2, c3, c4 = st.columns(4)
        region = c1.selectbox("Region", ["all", "ph", "remote"])
        only_intern = c2.checkbox("Internships only")
        min_score = c3.slider("Min score", 0, 100, 0)
        text = c4.text_input("Search")
        v = df
        if region != "all":
            v = v[v.region == region]
        if only_intern:
            v = v[v.internship]
        if min_score:
            v = v[v.score.fillna(-1) >= min_score]
        if text:
            m = v.title.str.contains(text, case=False) | v.company.str.contains(text, case=False)
            v = v[m]
        v = v.sort_values("score", ascending=False, na_position="last")
        st.dataframe(v, hide_index=True, width="stretch",
                     column_config={"url": st.column_config.LinkColumn("link", display_text="open")})
        st.caption(f"{len(v)} of {len(df)} jobs. Use the Job detail tab and enter an id.")

with tab_detail:
    job_id = st.number_input("Job id", min_value=1, step=1, value=1)
    with db.session() as s:
        job = s.get(Job, int(job_id))
        if not job:
            st.info("No job with that id.")
        else:
            st.subheader(f"{job.title} at {job.company}")
            st.write(f"{job.location} | source: {job.source} | score: {job.score}")
            st.link_button("Open posting", job.url)
            if job.score is not None:
                st.write("**Why it matches**")
                for r in job.reasons():
                    st.write(f"- {r}")
                st.write("**Missing skills:** " + (", ".join(job.missing()) or "none"))
            with st.expander("Description"):
                st.text(job.description[:6000])
            a = tracker.get_or_create(s, job.id)
            if st.button("Prepare application (AI)"):
                try:
                    from job_goblin.apply import tailor
                    from job_goblin.profile import load_profile
                    config.require_api_key()
                    letter, answers = tailor.prepare(job, load_profile())
                    a = tracker.save_materials(s, job.id, letter, answers)
                    st.success("Materials prepared.")
                except Exception as e:
                    st.error(str(e))
            if a.cover_letter:
                st.text_area("Cover letter", a.cover_letter, height=260)
                for q, ans in json.loads(a.answers or "{}").items():
                    st.write(f"**{q}**")
                    st.write(ans)
            if st.button("Open browser and fill form (you submit)"):
                subprocess.Popen([sys.executable, "-m", "job_goblin.cli", "apply", str(job.id)])
                st.info("Browser launching. Review the form and submit it yourself.")

with tab_tracker:
    with db.session() as s:
        apps = s.exec(select(Application)).all()
        if not apps:
            st.info("No tracked applications yet.")
        for a in apps:
            j = s.get(Job, a.job_id)
            cols = st.columns([4, 2, 1])
            cols[0].write(f"#{a.job_id} {j.title if j else '?'} at {j.company if j else '?'}")
            new = cols[1].selectbox("status", APPLICATION_STATUSES, index=APPLICATION_STATUSES.index(a.status),
                                    key=f"st{a.id}", label_visibility="collapsed")
            if cols[2].button("Save", key=f"sv{a.id}") and new != a.status:
                tracker.set_status(s, a.job_id, new)
                st.rerun()

with tab_insights:
    st.write("Run `job-goblin insights` to extract skills and generate the report, then view it here.")
    with db.session() as s:
        jobs = [j for j in s.exec(select(Job)).all() if j.skills]
    if not jobs:
        st.info("No skill data yet.")
    else:
        from collections import Counter
        from job_goblin.insights import demand, salary_stats, top_companies
        region = st.selectbox("Region ", ["all", "ph", "remote"])
        c, total = demand(jobs, region)
        top = pd.DataFrame(c.most_common(20), columns=["skill", "jobs"])
        if not top.empty:
            st.plotly_chart(px.bar(top, x="jobs", y="skill", orientation="h",
                                   title=f"Top skills ({total} jobs)"), width="stretch")
        comp = pd.DataFrame(top_companies(jobs), columns=["company", "jobs"])
        st.plotly_chart(px.bar(comp, x="company", y="jobs", title="Top hiring companies"), width="stretch")
        st.json(salary_stats(jobs))

with tab_settings:
    try:
        st.write(f"Provider: {config.provider_info()['label']} | Model: `{config.model_name()}`")
        st.write(f"Resume present: {config.RESUME_PATH.exists()} | API key set: {config.has_key()}")
    except config.ConfigError as e:
        st.error(str(e))
    with db.session() as s:
        logs = s.exec(select(UsageLog)).all()
    if logs:
        ldf = pd.DataFrame([l.model_dump() for l in logs])
        st.metric("Total spend (USD)", f"{ldf.cost_usd.sum():.4f}")
        st.dataframe(ldf.groupby("purpose")[["input_tokens", "output_tokens", "cache_read_tokens",
                                             "cache_write_tokens", "cost_usd"]].sum())
    else:
        st.info("No AI usage logged yet.")
