import json

import httpx
import pytest

from app.integrations.openai_assistant import (
    OPENAI_RESPONSES_URL,
    OpenAINotConfigured,
    OpenAIRequestError,
    generate_assistant_reply,
)


@pytest.mark.asyncio
async def test_openai_assistant_fails_closed_when_disabled(monkeypatch):
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "false")
    with pytest.raises(OpenAINotConfigured):
        await generate_assistant_reply("How do I find scholarships?", api_key="test-key")


@pytest.mark.asyncio
async def test_openai_assistant_uses_server_key_and_stateless_responses(monkeypatch):
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "true")
    captured = {}

    async def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["authorization"] = request.headers.get("Authorization")
        captured["payload"] = json.loads(request.content.decode())
        return httpx.Response(200, json={
            "output": [{"type": "message", "content": [
                {"type": "output_text", "text": "Check the official university website."}
            ]}]
        })

    answer = await generate_assistant_reply(
        "  How do I find scholarships?  ",
        api_key="server-only-test-key",
        model="gpt-6-luna",
        transport=httpx.MockTransport(handler),
    )

    assert answer == "Check the official university website."
    assert captured["url"] == OPENAI_RESPONSES_URL
    assert captured["authorization"] == "Bearer server-only-test-key"
    assert captured["payload"]["model"] == "gpt-6-luna"
    assert captured["payload"]["input"] == "How do I find scholarships?"
    assert captured["payload"]["store"] is False
    assert captured["payload"]["max_output_tokens"] == 500


@pytest.mark.asyncio
async def test_openai_assistant_does_not_echo_provider_error_body(monkeypatch):
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "true")

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, text="secret diagnostic payload")

    with pytest.raises(OpenAIRequestError, match="HTTP 401") as error:
        await generate_assistant_reply(
            "Help me plan my applications.",
            api_key="invalid-test-key",
            transport=httpx.MockTransport(handler),
        )
    assert "secret diagnostic payload" not in str(error.value)
