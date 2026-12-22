"""Celery tasks for RAHGO approved-source discovery and deadline expiry."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from celery import Celery
from sqlalchemy import select

from app.database import get_session_factory
from app.integrations.source_connectors import PublicSourceConnector, SourceConnectorError
from app.models import AgentRun, AgentTask, BackgroundJobLog, Opportunity, Source

import os

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
celery = Celery("rahgo", broker=REDIS_URL, backend=REDIS_URL)
celery.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone=os.getenv("RAHGO_TIMEZONE", "UTC"),
    enable_utc=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "collect-approved-rss-sources-hourly": {
            "task": "rahgo.collect_approved_rss_sources",
            "schedule": 3600.0,
        },
        "expire-due-published-opportunities-hourly": {
            "task": "rahgo.expire_due_opportunities",
            "schedule": 3600.0,
        },
    },
)


@celery.task(name="rahgo.collect_approved_rss_sources")
def collect_approved_rss_sources() -> dict:
    """Collect approved RSS source entries into private AgentTask outputs only."""
    factory = get_session_factory()
    connector = PublicSourceConnector()
    summary = {"sources_checked": 0, "entries_found": 0, "failures": 0}
    with factory() as db:
        sources = db.scalars(select(Source).where(
            Source.approval_status == "approved",
            Source.permission_status == "approved",
            Source.collection_method == "rss",
            Source.rss_feed_url.is_not(None),
        )).all()
        for source in sources:
            summary["sources_checked"] += 1
            task = AgentTask(
                agent_id="discovery",
                source_id=source.id,
                task_type="rss_discovery",
                status="running",
                input_payload={"source_id": str(source.id), "source_url": source.rss_feed_url},
            )
            db.add(task)
            db.flush()
            started = datetime.now(timezone.utc)
            try:
                entries = asyncio.run(connector.fetch_rss(source))
                private_candidates = [
                    {
                        "title": entry.title,
                        "url": entry.url,
                        "summary": entry.summary,
                        "published_at": entry.published_at,
                        "source_url": entry.source_url,
                        "discovered_at": started.isoformat(),
                    }
                    for entry in entries[:100]
                ]
                task.status = "completed"
                task.output_payload = {
                    "candidate_count": len(private_candidates),
                    "candidates": private_candidates,
                    "publication_status": "pending_human_review",
                }
                source.health_status = "healthy"
                source.last_success_at = datetime.now(timezone.utc)
                source.last_checked_at = datetime.now(timezone.utc)
                summary["entries_found"] += len(private_candidates)
            except SourceConnectorError as exc:
                task.status = "failed"
                task.error_summary = str(exc)[:1000]
                source.health_status = "error"
                source.last_error = str(exc)[:1000]
                source.last_checked_at = datetime.now(timezone.utc)
                summary["failures"] += 1
            except Exception as exc:
                task.status = "failed"
                task.error_summary = type(exc).__name__
                source.health_status = "error"
                source.last_error = type(exc).__name__
                source.last_checked_at = datetime.now(timezone.utc)
                summary["failures"] += 1
            db.add(AgentRun(
                task_id=task.id,
                agent_id="discovery",
                provider="rss",
                status=task.status,
                started_at=started,
                finished_at=datetime.now(timezone.utc),
                result_summary={"candidate_count": len(task.output_payload.get("candidates", [])) if task.output_payload else 0},
                error_summary=task.error_summary,
            ))
        db.add(BackgroundJobLog(
            queue_name="discovery",
            job_name="collect_approved_rss_sources",
            status="completed" if summary["failures"] == 0 else "partial",
            error_summary=f"{summary['failures']} source failures" if summary["failures"] else None,
        ))
        db.commit()
    return summary


@celery.task(name="rahgo.expire_due_opportunities")
def expire_due_opportunities() -> dict:
    """Hide published opportunity records whose verified deadline has passed."""
    factory = get_session_factory()
    now = datetime.now(timezone.utc)
    expired_count = 0
    with factory() as db:
        rows = db.scalars(select(Opportunity).where(
            Opportunity.publication_status == "published",
            Opportunity.status == "open",
            Opportunity.deadline.is_not(None),
            Opportunity.deadline <= now,
        )).all()
        for row in rows:
            row.status = "expired"
            row.publication_status = "expired"
            row.archived_at = now
            row.update_history = (row.update_history or []) + [{
                "event": "deadline_expired",
                "at": now.isoformat(),
                "actor": "system_deadline_worker",
            }]
            expired_count += 1
        db.add(BackgroundJobLog(
            queue_name="monitoring",
            job_name="expire_due_opportunities",
            status="completed",
            error_summary=None,
        ))
        db.commit()
    return {"expired": expired_count}
