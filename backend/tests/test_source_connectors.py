from types import SimpleNamespace

import httpx
import pytest

from app.integrations.source_connectors import PublicSourceConnector, SourceConnectorError


def approved_source(**overrides):
    values = {
        "approval_status": "approved",
        "permission_status": "approved",
        "collection_method": "rss",
        "domain": "jobs.example.org",
        "rss_feed_url": "https://jobs.example.org/feed.xml",
        "api_endpoint": None,
    }
    values.update(overrides)
    return SimpleNamespace(**values)


@pytest.mark.asyncio
async def test_rss_connector_extracts_only_same_domain_entries():
    xml = b"""<?xml version="1.0"?><rss><channel><item><title>Scholarship title</title><link>https://jobs.example.org/opportunity/123</link><description>Official notice</description><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>"""

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={"content-type": "application/rss+xml"}, content=xml)

    connector = PublicSourceConnector(transport=httpx.MockTransport(handler))
    result = await connector.fetch_rss(approved_source())
    assert len(result) == 1
    assert result[0].title == "Scholarship title"
    assert result[0].url == "https://jobs.example.org/opportunity/123"
    assert result[0].source_url == "https://jobs.example.org/feed.xml"


@pytest.mark.asyncio
async def test_unapproved_source_is_rejected_before_request():
    source = approved_source(approval_status="pending_review")
    connector = PublicSourceConnector()
    with pytest.raises(SourceConnectorError, match="not been approved"):
        await connector.fetch_rss(source)


@pytest.mark.asyncio
async def test_redirect_is_not_followed_automatically():
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(302, headers={"location": "https://attacker.example/collect"})

    connector = PublicSourceConnector(transport=httpx.MockTransport(handler))
    with pytest.raises(SourceConnectorError, match="redirected"):
        await connector.fetch_rss(approved_source())


@pytest.mark.asyncio
async def test_external_feed_host_is_rejected():
    source = approved_source(rss_feed_url="https://other.example.net/feed.xml")
    connector = PublicSourceConnector()
    with pytest.raises(SourceConnectorError, match="exact approved source domain"):
        await connector.fetch_rss(source)


@pytest.mark.asyncio
async def test_feed_entry_cannot_link_to_external_host():
    xml = b"""<rss><channel><item><title>Bad link</title><link>https://attacker.example/track</link></item></channel></rss>"""

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={"content-type": "application/rss+xml"}, content=xml)

    connector = PublicSourceConnector(transport=httpx.MockTransport(handler))
    with pytest.raises(SourceConnectorError, match="exact approved source domain"):
        await connector.fetch_rss(approved_source())
