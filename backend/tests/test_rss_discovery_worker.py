from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.integrations.source_connectors import FeedEntry
from app.models import AgentTask, Base, Opportunity, Source, SourceDiscoveryCandidate, SystemSetting
from app import worker


class FakeFeedConnector:
    def __init__(self, entries):
        self.entries = entries

    async def fetch_rss(self, _source):
        return self.entries


def setup_worker(monkeypatch, entries):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    with factory() as db:
        source = Source(
            name="Official research portal",
            canonical_url="https://research.example.org/",
            domain="research.example.org",
            source_type="official_provider",
            collection_method="rss",
            rss_feed_url="https://research.example.org/feed.xml",
            permission_status="approved",
            approval_status="approved",
            health_status="healthy",
        )
        db.add(source)
        db.add(SystemSetting(
            key="agent-control:discovery",
            value={"status":"running"},
            is_secret_reference=False,
        ))
        db.commit()
        source_id = source.id

    monkeypatch.setattr(worker,"get_session_factory",lambda:factory)
    monkeypatch.setattr(worker,"PublicSourceConnector",lambda:FakeFeedConnector(entries))
    return factory,source_id


def test_rss_worker_persists_candidates_and_deduplicates_urls(monkeypatch):
    entries = [
        FeedEntry(
            title="Research scholarship 2027",
            url="https://research.example.org/opportunities/scholarship-2027",
            summary="Official research funding announcement.",
            published_at="2027-01-10",
            source_url="https://research.example.org/feed.xml",
        ),
        FeedEntry(
            title="Research scholarship 2027",
            url="https://research.example.org/opportunities/scholarship-2027",
            summary="Repeat feed item.",
            published_at="2027-01-10",
            source_url="https://research.example.org/feed.xml",
        ),
    ]
    factory,source_id=setup_worker(monkeypatch,entries)

    first=worker.collect_approved_rss_sources()
    assert first["sources_checked"]==1
    assert first["entries_found"]==2
    assert first["candidates_added"]==1
    assert first["duplicates_flagged"]==0

    with factory() as db:
        candidates=db.scalars(select(SourceDiscoveryCandidate)).all()
        assert len(candidates)==1
        assert candidates[0].status=="pending_review"
        assert candidates[0].source_id==source_id
        assert candidates[0].canonical_url=="https://research.example.org/opportunities/scholarship-2027"
        first_candidate_id=candidates[0].id

    second=worker.collect_approved_rss_sources()
    assert second["sources_checked"]==1
    assert second["candidates_added"]==0
    assert second["duplicates_flagged"]==0

    with factory() as db:
        candidates=db.scalars(select(SourceDiscoveryCandidate)).all()
        assert len(candidates)==1
        assert candidates[0].id==first_candidate_id
        tasks=db.scalars(select(AgentTask).where(AgentTask.task_type=="rss_discovery")).all()
        assert len(tasks)==2


def test_rss_worker_flags_existing_opportunity_as_duplicate(monkeypatch):
    entries = [
        FeedEntry(
            title="Existing research position",
            url="https://research.example.org/opportunities/existing-position",
            summary="This listing is already stored.",
            published_at=None,
            source_url="https://research.example.org/feed.xml",
        )
    ]
    factory,source_id=setup_worker(monkeypatch,entries)
    with factory() as db:
        db.add(Opportunity(
            title="Existing research position",
            slug="existing-research-position",
            kind="research",
            official_url="https://research.example.org/opportunities/existing-position",
            original_source_url="https://research.example.org/opportunities/existing-position",
            source_id=source_id,
            application_fee_status="unknown",
            compensation_status="unknown",
            publication_status="pending_review",
            verification_status="unverified",
        ))
        db.commit()

    result=worker.collect_approved_rss_sources()
    assert result["duplicates_flagged"]==1
    assert result["candidates_added"]==0
    with factory() as db:
        candidate=db.scalar(select(SourceDiscoveryCandidate))
        assert candidate.status=="duplicate"
        assert candidate.duplicate_of_opportunity_id is not None


def test_rss_worker_stays_idle_when_discovery_agent_is_paused(monkeypatch):
    entries = [
        FeedEntry(
            title="Paused listing",
            url="https://research.example.org/opportunities/paused",
            summary=None,
            published_at=None,
            source_url="https://research.example.org/feed.xml",
        )
    ]
    factory,source_id=setup_worker(monkeypatch,entries)
    with factory() as db:
        setting=db.get(SystemSetting,"agent-control:discovery")
        setting.value={"status":"paused"}
        db.commit()

    result=worker.collect_approved_rss_sources()
    assert result["skipped"] is True
    with factory() as db:
        assert db.scalar(select(SourceDiscoveryCandidate.id)) is None
        assert db.scalar(select(AgentTask.id).where(AgentTask.task_type=="rss_discovery")) is None
