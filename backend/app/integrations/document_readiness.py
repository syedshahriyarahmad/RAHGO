"""Live dependency probes for the private document pipeline.

These probes are intentionally fail-closed. Configured environment variables alone
must never be treated as proof that scanning or background processing works.
"""
from __future__ import annotations

import os

import clamd
import redis
from celery import Celery


def document_pipeline_readiness() -> dict[str, bool]:
    storage_configured = all(
        os.getenv(name, "").strip()
        for name in ("S3_ENDPOINT_URL", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_DOCUMENTS_BUCKET")
    )

    scanner_reachable = False
    clamd_host = os.getenv("CLAMD_HOST", "").strip()
    if clamd_host:
        try:
            scanner = clamd.ClamdNetworkSocket(
                host=clamd_host,
                port=int(os.getenv("CLAMD_PORT", "3310")),
                timeout=2,
            )
            scanner_reachable = scanner.ping() == "PONG"
        except Exception:
            scanner_reachable = False

    redis_reachable = False
    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        try:
            broker = redis.Redis.from_url(
                redis_url,
                socket_connect_timeout=1.5,
                socket_timeout=1.5,
                health_check_interval=0,
            )
            redis_reachable = bool(broker.ping())
            broker.close()
        except Exception:
            redis_reachable = False

    worker_connected = False
    if redis_reachable:
        try:
            worker_app = Celery("rahgo-health-probe", broker=redis_url)
            worker_app.conf.broker_connection_timeout = 1.5
            worker_app.conf.broker_connection_retry_on_startup = False
            worker_connected = bool(worker_app.control.inspect(timeout=1.5).ping() or {})
        except Exception:
            worker_connected = False

    scheduler_connected = False
    if redis_reachable:
        try:
            heartbeat_client = redis.Redis.from_url(
                redis_url, socket_connect_timeout=1.5, socket_timeout=1.5
            )
            scheduler_connected = bool(heartbeat_client.exists("rahgo:beat:heartbeat"))
            heartbeat_client.close()
        except Exception:
            scheduler_connected = False

    background_ready = redis_reachable and worker_connected and scheduler_connected
    uploads_enabled = (
        os.getenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", "false").lower() == "true"
        and storage_configured
        and scanner_reachable
        and background_ready
    )
    return {
        "document_storage_configured": storage_configured,
        "document_scanning_configured": scanner_reachable,
        "redis_broker_configured": redis_reachable,
        "background_worker_connected": worker_connected,
        "background_scheduler_connected": scheduler_connected,
        "background_processing_configured": background_ready,
        "document_uploads_enabled": uploads_enabled,
    }
