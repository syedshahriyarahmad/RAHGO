import json

import httpx
import pytest

from app.integrations.tinyfish import (
    SOURCE_ALLOWLIST,
    TinyFishClient,
    TinyFishNotConfigured,
    TinyFishRunError,
    UnknownSource,
)


@pytest.mark.asyncio
async def test_missing_key_fails_closed():
    client = TinyFishClient(api_key="")
    with pytest.raises(TinyFishNotConfigured):
        await client.run_read_only_source_pilot("euraxess-jobs")


@pytest.mark.asyncio
async def test_unknown_source_is_rejected_before_network():
    client = TinyFishClient(api_key="test-key")
    with pytest.raises(UnknownSource):
        await client.run_read_only_source_pilot("https://unapproved.example")


@pytest.mark.asyncio
async def test_only_allowlisted_source_url_is_sent_and_result_stays_private():
    captured = {}

    async def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["headers"] = request.headers
        captured["payload"] = json.loads(request.content.decode())
        body = (
            'data: {"type":"STARTED","run_id":"test-run"}\n\n'
            'data: {"type":"COMPLETE","run_id":"test-run","status":"COMPLETED","result":{"source_name":"EURAXESS Jobs Search"}}\n\n'
        )
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, text=body)

    transport = httpx.MockTransport(handler)
    client = TinyFishClient(api_key="test-key", transport=transport)

    result = await client.run_read_only_source_pilot("euraxess-jobs")

    assert captured["url"] == "https://agent.tinyfish.ai/v1/automation/run-sse"
    assert captured["headers"]["X-API-Key"] == "test-key"
    assert captured["payload"]["url"] == SOURCE_ALLOWLIST["euraxess-jobs"]["url"]
    assert "read-only" in captured["payload"]["goal"].lower()
    assert result["status"] == "COMPLETED"
    assert result["publication_status"] == "pending_human_review"


@pytest.mark.asyncio
async def test_missing_complete_event_is_rejected():
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            headers={"content-type": "text/event-stream"},
            text='data: {"type":"STARTED","run_id":"test-run"}\n\n',
        )

    client = TinyFishClient(api_key="test-key", transport=httpx.MockTransport(handler))
    with pytest.raises(TinyFishRunError):
        await client.run_read_only_source_pilot("euraxess-jobs")
