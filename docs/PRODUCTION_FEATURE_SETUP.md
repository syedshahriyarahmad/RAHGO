# RAHGO production feature activation

This runbook separates source-code support from a working production service. Do not set an enable flag until the corresponding dependency is deployed and its live health check passes.

## 1. Required service topology

The current production API is deployed as a Vercel serverless function. It cannot host persistent Celery worker or Celery Beat processes. The document pipeline requires a container host or another platform that supports always-on processes and private service networking.

Deploy these components on a platform with private networking:

| Component | Process / purpose |
|---|---|
| FastAPI API | Authenticated application API |
| Redis | Celery broker and scheduler heartbeat store |
| ClamAV daemon | Private TCP scanner on port 3310; never expose publicly |
| Celery worker | Executes document scanning, reminders, discovery and indexing tasks |
| Celery Beat | Dispatches periodic tasks, including the scanner queue and heartbeat |

Use the same private Redis URL for API, worker and Beat. Use the same database and private S3-compatible document storage credentials for API and worker. Restrict ClamAV and Redis to the private network.

## 2. Process commands

Run from backend/ with the production environment loaded:

- API: uvicorn app.main:app --host 0.0.0.0 --port 8000
- Worker: celery -A app.worker.celery worker --loglevel=INFO --concurrency=2
- Scheduler: celery -A app.worker.celery beat --loglevel=INFO

ClamAV must be reachable from both API and worker at CLAMD_HOST:CLAMD_PORT. Configure the worker with the same DATABASE_URL, REDIS_URL, S3_ENDPOINT_URL, S3_DOCUMENTS_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, CLAMD_HOST, CLAMD_PORT and CLAMD_TIMEOUT_SECONDS.

## 3. Document upload activation order

1. Configure private storage and verify a server-side write/read/delete test.
2. Deploy Redis and confirm the API health probe can PING it.
3. Deploy ClamAV and confirm the daemon answers PING from the API network.
4. Deploy the Celery worker and confirm the API health endpoint sees a worker response.
5. Deploy Celery Beat. It dispatches rahgo.background_scheduler_heartbeat every 30 seconds; the API reports scheduler readiness only while its 120-second Redis heartbeat exists.
6. Check GET /api/v1/health and verify storage, scanner, Redis, worker and scheduler are all true.
7. Only then set RAHGO_DOCUMENT_UPLOADS_ENABLED=true.
8. Test with a harmless non-sensitive file. Verify it remains unavailable while pending scan and is downloadable only after scan status becomes clean.

The upload endpoint repeats live dependency probes and fails closed if a service stops responding. Never remove the scan gate or mark a file clean from the browser.

## 4. OpenAI assistant activation

The API key belongs only in the backend secret manager; never put it in a NEXT_PUBLIC_ variable, browser storage, GitHub source, or client-side code.

Set:
- OPENAI_API_KEY
- OPENAI_MODEL=gpt-6-luna (or another model explicitly enabled for the API project)
- RAHGO_AI_EXECUTION_ENABLED=true to enable authenticated student assistant requests
- RAHGO_PUBLIC_AI_ENABLED=true only if the public website chat should also call the API

OpenAI API usage is billed separately from a ChatGPT subscription. Apply project spend limits and rate limits before enabling public chat. The frontend now reads public_ai_assistant_enabled from API health and displays Online/Unavailable rather than pretending the assistant is active.

## 5. TinyFish

Set TINYFISH_API_KEY only in the backend secret manager. The repository adapter is server-side and allowlist-based; it is currently a read-only EURAXESS pilot, not a general opportunity crawler. A key alone does not make discovery workflows operational. Persist results as private candidates and require human review before publication. Confirm provider billing and set usage limits before running any agent jobs.

## 6. Verify after deployment

- GET /api/v1/health: verify the live feature readiness values.
- Confirm worker and Beat logs show successful task execution.
- Run one harmless upload through the real student UI.
- Confirm pending_scan is not downloadable and clean is downloadable.
- Test student and public AI separately if both flags are enabled.
- Confirm no API key or storage secret is present in frontend bundles or logs.

Do not claim production activation until these live acceptance checks pass. Current RAHGO production environment does not yet contain the Redis, ClamAV, OpenAI or TinyFish configuration required by these steps. Creating persistent worker/scanner infrastructure may incur hosting charges; obtain explicit budget approval before provisioning paid services.