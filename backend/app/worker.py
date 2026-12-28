"""Celery tasks for RAHGO approved-source discovery and deadline expiry."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import hashlib
import secrets
from urllib.parse import quote, urlsplit, urlunsplit

from celery import Celery
from sqlalchemy import func, or_, select

from app.database import get_session_factory
from app.integrations.source_connectors import PublicSourceConnector, SourceConnectorError
from app.integrations.search_index import MeiliSearchAdapter, SearchIndexError
from app.integrations.document_scanner import DocumentScanError, InfectedDocument, ScannerNotConfigured, scan_with_clamav, validate_document_bytes
from app.storage import StorageNotConfigured, StorageOperationError, read_object
from app.services.auth import _send_email, hash_secret
from app.models import AgentRun, AgentTask, ApplicationDocument, ApplicationReminder, BackgroundJobLog, Notification, Opportunity, Source, NewsletterCampaign, NewsletterSubscriber, SystemSetting, SourceDiscoveryCandidate

import os
import redis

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
        "sync-published-search-index-every-minute": {
            "task": "rahgo.sync_published_search_index",
            "schedule": 60.0,
        },
        "scan-private-documents-every-minute": {
            "task": "rahgo.scan_pending_documents",
            "schedule": 60.0,
        },
        "refresh-background-scheduler-heartbeat": {
            "task": "rahgo.background_scheduler_heartbeat",
            "schedule": 30.0,
        },
        "deliver-newsletter-campaigns-every-minute": {
            "task": "rahgo.send_newsletter_campaigns",
            "schedule": 60.0,
        },
        "deliver-application-reminders-every-minute": {
            "task": "rahgo.deliver_application_reminders",
            "schedule": 60.0,
        },
    },
)


@celery.task(name="rahgo.collect_approved_rss_sources")
def collect_approved_rss_sources() -> dict:
    """Collect approved RSS source entries into private AgentTask outputs only."""
    factory = get_session_factory()
    connector = PublicSourceConnector()
    summary = {"sources_checked": 0, "entries_found": 0, "candidates_added": 0, "duplicates_flagged": 0, "failures": 0}
    with factory() as db:
        discovery_setting = db.get(SystemSetting, "agent-control:discovery")
        discovery_status = discovery_setting.value.get("status", "paused") if discovery_setting and isinstance(discovery_setting.value, dict) else "paused"
        if discovery_status != "running":
            return {"sources_checked": 0, "entries_found": 0, "candidates_added": 0, "duplicates_flagged": 0, "failures": 0, "skipped": True, "reason": "Discovery agent is paused."}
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
                attempt_count=1,
                input_payload={"source_id": str(source.id), "source_url": source.rss_feed_url},
            )
            db.add(task)
            db.flush()
            started = datetime.now(timezone.utc)
            try:
                entries = asyncio.run(connector.fetch_rss(source))
                private_candidates = []
                newly_added = 0
                duplicates_flagged = 0
                now = datetime.now(timezone.utc)
                for entry in entries[:100]:
                    parsed = urlsplit(entry.url)
                    canonical_url = urlunsplit((
                        parsed.scheme.lower(),
                        (parsed.hostname or "").lower() + ((":" + str(parsed.port)) if parsed.port else ""),
                        parsed.path.rstrip("/") or "/",
                        parsed.query,
                        "",
                    ))
                    normalized_title = " ".join(entry.title.lower().split())[:320]
                    existing_candidate = db.scalar(select(SourceDiscoveryCandidate).where(
                        SourceDiscoveryCandidate.canonical_url == canonical_url
                    ))
                    if existing_candidate is not None:
                        existing_candidate.last_seen_at = now
                        continue

                    duplicate = db.scalar(select(Opportunity).where(or_(
                        Opportunity.official_url == canonical_url,
                        Opportunity.original_source_url == canonical_url,
                        func.lower(Opportunity.title) == normalized_title,
                    )).limit(1))
                    candidate = SourceDiscoveryCandidate(
                        source_id=source.id,
                        agent_task_id=task.id,
                        title=entry.title[:320],
                        normalized_title=normalized_title,
                        canonical_url=canonical_url,
                        summary=(entry.summary or "")[:12000] or None,
                        published_at_raw=(entry.published_at or "")[:180] or None,
                        discovered_at=now,
                        last_seen_at=now,
                        status="duplicate" if duplicate else "pending_review",
                        duplicate_of_opportunity_id=duplicate.id if duplicate else None,
                        review_reason="Matched existing opportunity by official URL or exact normalized title." if duplicate else None,
                    )
                    db.add(candidate)
                    db.flush()
                    private_candidates.append({
                        "candidate_id": str(candidate.id),
                        "title": candidate.title,
                        "url": candidate.canonical_url,
                        "summary": candidate.summary,
                        "published_at": candidate.published_at_raw,
                        "status": candidate.status,
                    })
                    if duplicate:
                        duplicates_flagged += 1
                    else:
                        newly_added += 1

                task.status = "completed"
                task.output_payload = {
                    "candidate_count": len(private_candidates),
                    "new_candidates": newly_added,
                    "duplicates_flagged": duplicates_flagged,
                    "candidates": private_candidates,
                    "publication_status": "pending_human_review",
                }
                source.health_status = "healthy"
                source.last_success_at = now
                source.last_checked_at = now
                summary["entries_found"] += len(entries[:100])
                summary["candidates_added"] += newly_added
                summary["duplicates_flagged"] += duplicates_flagged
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
        deadline_setting = db.get(SystemSetting, "agent-control:deadline")
        deadline_status = deadline_setting.value.get("status", "running") if deadline_setting and isinstance(deadline_setting.value, dict) else "running"
        if deadline_status != "running":
            return {"expired": 0, "skipped": True, "reason": "Deadline agent is paused."}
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



@celery.task(name="rahgo.sync_published_search_index")
def sync_published_search_index() -> dict:
    """Process index outbox tasks created by the human publishing service."""
    factory = get_session_factory()
    adapter = MeiliSearchAdapter()
    summary = {"queued": 0, "indexed": 0, "failed": 0}
    with factory() as db:
        tasks = db.scalars(select(AgentTask).where(
            AgentTask.agent_id == "search-indexer",
            AgentTask.task_type.in_(["meili_index", "meili_delete"]),
            AgentTask.status == "queued",
        ).order_by(AgentTask.created_at.asc()).limit(100)).all()
        summary["queued"] = len(tasks)
        for task in tasks:
            task.status = "running"
            task.attempt_count += 1
            db.flush()
            try:
                opportunity_id = (task.input_payload or {}).get("opportunity_id")
                opportunity = db.get(Opportunity, opportunity_id) if opportunity_id else None
                if opportunity is None:
                    raise ValueError("Opportunity record is missing.")
                if task.task_type == "meili_delete":
                    adapter.delete_opportunity(opportunity_id)
                    task.status = "completed"
                    task.output_payload = {"deleted": True, "opportunity_id": str(opportunity_id)}
                    summary["indexed"] += 1
                else:
                    if opportunity.publication_status != "published" or opportunity.archived_at is not None:
                        raise ValueError("Only published, non-archived records can enter search.")
                    adapter.upsert_published(opportunity)
                    task.status = "completed"
                    task.output_payload = {"indexed": True, "opportunity_id": str(opportunity.id)}
                    summary["indexed"] += 1
            except Exception as exc:
                task.status = "failed"
                task.error_summary = str(exc)[:1000]
                summary["failed"] += 1
            db.add(AgentRun(
                task_id=task.id,
                agent_id="search-indexer",
                provider="meilisearch",
                status=task.status,
                finished_at=datetime.now(timezone.utc),
                result_summary=task.output_payload,
                error_summary=task.error_summary,
            ))
        db.add(BackgroundJobLog(
            queue_name="search-index",
            job_name="sync_published_search_index",
            status="completed" if summary["failed"] == 0 else "partial",
            error_summary=f"{summary['failed']} index tasks failed" if summary["failed"] else None,
        ))
        db.commit()
    return summary


@celery.task(name="rahgo.scan_pending_documents")
def scan_pending_documents() -> dict:
    """Validate and malware-scan uploaded documents. Downloads stay blocked until clean."""
    factory = get_session_factory()
    summary = {"queued": 0, "clean": 0, "infected": 0, "rejected": 0, "deferred": 0}
    with factory() as db:
        documents = db.scalars(select(ApplicationDocument).where(
            ApplicationDocument.upload_status == "uploaded",
            ApplicationDocument.scan_status == "pending_scan",
        ).order_by(ApplicationDocument.created_at.asc()).limit(50)).all()
        summary["queued"] = len(documents)
        for document in documents:
            try:
                content = read_object(document.object_key, max_bytes=20 * 1024 * 1024)
                validate_document_bytes(document.original_filename, document.mime_type, content)
                scan_with_clamav(content)
                document.sha256_hash = hashlib.sha256(content).hexdigest()
                document.scan_status = "clean"
                document.scanned_at = datetime.now(timezone.utc)
                document.scan_error = None
                summary["clean"] += 1
            except InfectedDocument as exc:
                document.scan_status = "infected"
                document.upload_status = "quarantined"
                document.scanned_at = datetime.now(timezone.utc)
                document.scan_error = str(exc)[:500]
                summary["infected"] += 1
            except ScannerNotConfigured as exc:
                # Fail closed without destroying the user's upload. It remains
                # pending and cannot be downloaded until the scanner is online.
                document.scan_error = str(exc)[:500]
                summary["deferred"] += 1
            except (DocumentScanError, StorageNotConfigured, StorageOperationError) as exc:
                document.scan_status = "rejected"
                document.upload_status = "rejected"
                document.scanned_at = datetime.now(timezone.utc)
                document.scan_error = str(exc)[:500]
                summary["rejected"] += 1
            except Exception as exc:
                document.scan_error = type(exc).__name__
                summary["deferred"] += 1
        db.add(BackgroundJobLog(
            queue_name="private-documents",
            job_name="scan_pending_documents",
            status="completed" if summary["deferred"] == 0 else "partial",
            error_summary=f"{summary['deferred']} documents deferred pending scanner/storage availability" if summary["deferred"] else None,
        ))
        db.commit()
    return summary


@celery.task(name="rahgo.send_newsletter_campaigns")
def send_newsletter_campaigns() -> dict:
    """Deliver queued campaigns only to confirmed, currently subscribed emails."""
    factory = get_session_factory()
    summary = {"queued": 0, "sent": 0, "failed": 0}
    app_url = os.getenv("RAHGO_PUBLIC_APP_URL", "").strip().rstrip("/")
    if not app_url.startswith("https://"):
        return {"queued": 0, "sent": 0, "failed": 1, "reason": "RAHGO_PUBLIC_APP_URL is not configured."}

    with factory() as db:
        tasks = db.scalars(select(AgentTask).where(
            AgentTask.agent_id == "newsletter-delivery",
            AgentTask.task_type == "newsletter_campaign",
            AgentTask.status == "queued",
        ).order_by(AgentTask.created_at.asc()).limit(10)).all()
        summary["queued"] = len(tasks)

        for task in tasks:
            task.status = "running"
            db.flush()
            campaign_id = (task.input_payload or {}).get("campaign_id")
            campaign = db.get(NewsletterCampaign, campaign_id) if campaign_id else None
            if campaign is None:
                task.status = "failed"
                task.error_summary = "Newsletter campaign record is missing."
                summary["failed"] += 1
                continue

            campaign.status = "sending"
            campaign.started_at = datetime.now(timezone.utc)
            db.commit()

            recipients = db.scalars(select(NewsletterSubscriber).where(
                NewsletterSubscriber.verified_at.is_not(None),
                NewsletterSubscriber.unsubscribed_at.is_(None),
            ).order_by(NewsletterSubscriber.consent_at.asc())).all()

            campaign.recipient_count = len(recipients)
            campaign.sent_count = 0
            campaign.failed_count = 0
            for subscriber in recipients:
                raw_unsubscribe_token = secrets.token_urlsafe(32)
                unsubscribe_url = (
                    f"{app_url}/newsletter/unsubscribe?token={quote(raw_unsubscribe_token)}"
                )
                message = (
                    campaign.body_text.strip()
                    + "\\n\\n------------------------------\\n"
                    + "You received this message because you confirmed RAHGO newsletter emails.\\n"
                    + "Unsubscribe: "
                    + unsubscribe_url
                    + "\\n"
                )
                try:
                    _send_email(subscriber.email, campaign.subject, message)
                    subscriber.unsubscribe_token_hash = hash_secret(raw_unsubscribe_token)
                    campaign.sent_count += 1
                    summary["sent"] += 1
                except Exception as exc:
                    campaign.failed_count += 1
                    summary["failed"] += 1
                    task.error_summary = (task.error_summary or "") + (
                        f"Recipient delivery failed: {type(exc).__name__}; "
                    )
                db.commit()

            campaign.completed_at = datetime.now(timezone.utc)
            if campaign.failed_count == 0:
                campaign.status = "completed"
                task.status = "completed"
            elif campaign.sent_count > 0:
                campaign.status = "partial"
                task.status = "completed"
            else:
                campaign.status = "failed"
                task.status = "failed"
            task.output_payload = {
                "campaign_id": str(campaign.id),
                "recipient_count": campaign.recipient_count,
                "sent_count": campaign.sent_count,
                "failed_count": campaign.failed_count,
            }
            db.add(AgentRun(
                task_id=task.id,
                agent_id="newsletter-delivery",
                provider="smtp",
                status=task.status,
                finished_at=datetime.now(timezone.utc),
                result_summary=task.output_payload,
                error_summary=task.error_summary,
            ))
            db.add(BackgroundJobLog(
                queue_name="newsletter",
                job_name="send_newsletter_campaigns",
                status=campaign.status,
                error_summary=f"{campaign.failed_count} email deliveries failed" if campaign.failed_count else None,
            ))
            db.commit()
    return summary


@celery.task(name="rahgo.deliver_application_reminders")
def deliver_application_reminders() -> dict:
    """Convert due user reminders into in-app notifications exactly once."""
    factory = get_session_factory()
    now = datetime.now(timezone.utc)
    delivered = 0
    with factory() as db:
        due = db.scalars(
            select(ApplicationReminder)
            .where(
                ApplicationReminder.sent_at.is_(None),
                ApplicationReminder.remind_at <= now,
            )
            .order_by(ApplicationReminder.remind_at.asc())
            .limit(500)
        ).all()
        for reminder in due:
            db.add(Notification(
                user_id=reminder.user_id,
                notification_type="application_reminder",
                title="Application reminder",
                body=reminder.message,
                data={"application_id": str(reminder.application_id), "reminder_id": str(reminder.id)},
            ))
            reminder.sent_at = now
            delivered += 1
        db.add(BackgroundJobLog(
            queue_name="notifications",
            job_name="deliver_application_reminders",
            status="completed",
            error_summary=None,
        ))
        db.commit()
    return {"delivered": delivered}


@celery.task(name="rahgo.background_scheduler_heartbeat")
def background_scheduler_heartbeat() -> dict:
    """Record a short-lived heartbeat proving Celery Beat is dispatching jobs."""
    broker_url = os.getenv("REDIS_URL", "").strip()
    if not broker_url:
        raise RuntimeError("REDIS_URL is not configured.")
    client = redis.Redis.from_url(
        broker_url, socket_connect_timeout=2, socket_timeout=2
    )
    client.set("rahgo:beat:heartbeat", str(datetime.now(timezone.utc).timestamp()), ex=120)
    client.close()
    return {"heartbeat": "ok"}
