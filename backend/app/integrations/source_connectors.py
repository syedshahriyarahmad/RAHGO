"""Permitted public RSS/API connector primitives for RAHGO.

These connectors do not crawl arbitrary websites. They require an explicitly
approved Source row, an HTTPS endpoint on that source's exact domain, and a
declared collection method. Robots/terms/rights review remains an admin task.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
from urllib.parse import urlsplit

import httpx
from defusedxml import ElementTree


class SourceConnectorError(RuntimeError):
    pass


@dataclass(frozen=True)
class FeedEntry:
    title: str
    url: str
    summary: str | None
    published_at: str | None
    source_url: str


class PublicSourceConnector:
    def __init__(
        self,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout_seconds: float = 20.0,
        max_bytes: int = 2_000_000,
    ) -> None:
        self._transport = transport
        self._timeout = httpx.Timeout(timeout_seconds, connect=8.0)
        self._max_bytes = max_bytes

    @staticmethod
    def _assert_approved(source: Any, method: str) -> None:
        if getattr(source, "approval_status", None) != "approved":
            raise SourceConnectorError("Source has not been approved by an administrator.")
        if getattr(source, "permission_status", None) != "approved":
            raise SourceConnectorError("Source collection permission has not been approved.")
        if getattr(source, "collection_method", None) != method:
            raise SourceConnectorError(f"Source is not approved for the {method} connector.")

    @staticmethod
    def _assert_same_official_host(url: str, source: Any) -> None:
        parsed = urlsplit(url)
        expected = (getattr(source, "domain", "") or "").lower().strip()
        actual = (parsed.hostname or "").lower().strip()
        if parsed.scheme != "https" or not actual or actual != expected:
            raise SourceConnectorError("Connector URL must use HTTPS and match the exact approved source domain.")
        if parsed.username or parsed.password:
            raise SourceConnectorError("Credentials in source URLs are not permitted.")

    async def _fetch(self, url: str, source: Any, accept: str) -> httpx.Response:
        self._assert_same_official_host(url, source)
        headers = {"Accept": accept, "User-Agent": "RAHGO-ApprovedSourceConnector/1.0"}
        async with httpx.AsyncClient(
            transport=self._transport,
            timeout=self._timeout,
            follow_redirects=False,
            headers=headers,
        ) as client:
            response = await client.get(url)
        if 300 <= response.status_code < 400:
            raise SourceConnectorError("Source redirected the request; re-review the destination before enabling it.")
        if response.status_code != 200:
            raise SourceConnectorError(f"Source returned HTTP {response.status_code}.")
        if len(response.content) > self._max_bytes:
            raise SourceConnectorError("Source response exceeded the configured size limit.")
        return response

    async def fetch_rss(self, source: Any) -> list[FeedEntry]:
        self._assert_approved(source, "rss")
        url = getattr(source, "rss_feed_url", None)
        if not url:
            raise SourceConnectorError("No RSS feed URL is configured for this source.")
        response = await self._fetch(url, source, "application/rss+xml, application/atom+xml, application/xml, text/xml")
        content_type = response.headers.get("content-type", "").lower()
        if "xml" not in content_type and "rss" not in content_type and "atom" not in content_type:
            raise SourceConnectorError("The approved RSS endpoint did not return an XML feed.")
        try:
            root = ElementTree.fromstring(response.content)
        except Exception as exc:
            raise SourceConnectorError("Could not safely parse the RSS/Atom feed.") from exc

        entries: list[FeedEntry] = []
        for node in root.iter():
            if node.tag.rsplit("}", 1)[-1].lower() not in {"item", "entry"}:
                continue
            values: dict[str, str] = {}
            for child in list(node):
                key = child.tag.rsplit("}", 1)[-1].lower()
                value = (child.text or "").strip()
                if key == "link" and not value:
                    value = child.attrib.get("href", "").strip()
                if value:
                    values[key] = value
            title = values.get("title", "")
            link = values.get("link", "")
            if not title or not link:
                continue
            self._assert_same_official_host(link, source)
            entries.append(FeedEntry(
                title=title[:320],
                url=link,
                summary=values.get("description") or values.get("summary"),
                published_at=values.get("pubdate") or values.get("published") or values.get("updated"),
                source_url=url,
            ))
        return entries

    async def fetch_public_json(self, source: Any) -> Any:
        self._assert_approved(source, "api")
        url = getattr(source, "api_endpoint", None)
        if not url:
            raise SourceConnectorError("No public API endpoint is configured for this source.")
        response = await self._fetch(url, source, "application/json")
        if "json" not in response.headers.get("content-type", "").lower():
            raise SourceConnectorError("The approved API endpoint did not return JSON.")
        try:
            return response.json()
        except ValueError as exc:
            raise SourceConnectorError("The public API response is not valid JSON.") from exc
