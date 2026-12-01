from __future__ import annotations

from sqlmodel import Session, select

from ..models import APPLICATION_STATUSES, Application, utcnow


def get_or_create(s: Session, job_id: int) -> Application:
    a = s.exec(select(Application).where(Application.job_id == job_id)).first()
    if not a:
        a = Application(job_id=job_id)
        s.add(a)
        s.commit()
        s.refresh(a)
    return a


def set_status(s: Session, job_id: int, status: str, notes: str | None = None) -> Application:
    if status not in APPLICATION_STATUSES:
        raise ValueError(f"status must be one of {APPLICATION_STATUSES}")
    a = get_or_create(s, job_id)
    a.status = status
    if notes is not None:
        a.notes = notes
    a.updated_at = utcnow()
    s.add(a)
    s.commit()
    return a


def save_materials(s: Session, job_id: int, cover_letter: str, answers_json: str) -> Application:
    a = get_or_create(s, job_id)
    a.cover_letter, a.answers = cover_letter, answers_json
    if a.status == "saved":
        a.status = "prepared"
    a.updated_at = utcnow()
    s.add(a)
    s.commit()
    return a
