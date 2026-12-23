from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app import worker
from app.models import (
    Application, ApplicationReminder, Base, Notification, Opportunity, User,
)


def test_due_application_reminders_create_notifications_once(monkeypatch):
    engine=create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    factory=sessionmaker(bind=engine,expire_on_commit=False)
    now=datetime.now(timezone.utc)
    with factory() as db:
        user=User(full_name="Reminder User",email="reminder@example.com",password_hash="not-used",account_status="active")
        db.add(user);db.flush()
        opportunity=Opportunity(
            title="Test opportunity",slug="test-opportunity",kind="scholarship",
            official_url="https://provider.example.org/test",
            original_source_url="https://provider.example.org/test",
            publication_status="published",verification_status="verified",
            application_fee_status="unknown",compensation_status="unknown",
        )
        db.add(opportunity);db.flush()
        application=Application(user_id=user.id,opportunity_id=opportunity.id,status="interested")
        db.add(application);db.flush()
        overdue=ApplicationReminder(
            user_id=user.id,application_id=application.id,
            remind_at=now-timedelta(minutes=2),message="Submit the application form",
        )
        future=ApplicationReminder(
            user_id=user.id,application_id=application.id,
            remind_at=now+timedelta(days=1),message="Check the application deadline",
        )
        db.add_all([overdue,future]);db.commit()
        overdue_id=overdue.id
        future_id=future.id
        user_id=user.id

    monkeypatch.setattr(worker,"get_session_factory",lambda:factory)
    first=worker.deliver_application_reminders()
    assert first["delivered"]==1
    with factory() as db:
        notifications=db.scalars(select(Notification).where(Notification.user_id==user_id)).all()
        assert len(notifications)==1
        assert notifications[0].notification_type=="application_reminder"
        assert notifications[0].body=="Submit the application form"
        assert db.get(ApplicationReminder,overdue_id).sent_at is not None
        assert db.get(ApplicationReminder,future_id).sent_at is None

    second=worker.deliver_application_reminders()
    assert second["delivered"]==0
    with factory() as db:
        notifications=db.scalars(select(Notification).where(Notification.user_id==user_id)).all()
        assert len(notifications)==1
