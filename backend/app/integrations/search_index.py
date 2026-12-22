"""Meilisearch adapter for published RAHGO opportunity records only."""
from __future__ import annotations

import os
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy.orm import Session

from app.models import Opportunity


class SearchIndexNotConfigured(RuntimeError):
    pass


class SearchIndexError(RuntimeError):
    pass


INDEX_UID = "rahgo_opportunities"
FILTERABLE = [
    "publication_status", "status", "kind", "subcategory", "country_code",
    "city", "degree_level", "field_of_study", "funding_type", "employment_type",
    "work_arrangement", "visa_sponsorship", "application_fee_status",
    "compensation_status", "deadline", "ielts_not_required", "entrance_exam_required", "english_taught", "tuition_status",
]
SEARCHABLE = [
    "title", "description", "kind", "subcategory", "country_code", "city",
    "degree_level", "field_of_study", "required_skills",
    "provider_name", "university_name",
]


class MeiliSearchAdapter:
    def __init__(self, *, base_url: str | None = None, api_key: str | None = None, timeout: float = 10):
        self.base_url = (base_url or os.getenv("MEILI_HOST", "")).rstrip("/")
        self.api_key = api_key or os.getenv("MEILI_MASTER_KEY", "")
        self.timeout = timeout

    @property
    def configured(self) -> bool:
        return bool(self.base_url and self.api_key)

    def _request(self, method: str, path: str, payload: dict[str, Any] | None = None) -> Any:
        if not self.configured:
            raise SearchIndexNotConfigured("Meilisearch is not configured.")
        try:
            response = httpx.request(
                method,
                self.base_url + path,
                json=payload,
                headers={"Authorization": "Bearer " + self.api_key, "Content-Type": "application/json"},
                timeout=self.timeout,
            )
            if response.status_code >= 400:
                raise SearchIndexError(f"Meilisearch returned HTTP {response.status_code}.")
            return response.json() if response.content else {}
        except httpx.HTTPError as exc:
            raise SearchIndexError("Meilisearch request failed.") from exc

    def ensure_index(self) -> Any:
        """Create/configure index. Run from deploy setup, not from public requests."""
        try:
            result = self._request("POST", "/indexes", {"uid": INDEX_UID, "primaryKey": "id"})
        except SearchIndexError as exc:
            # Index already exists can be a 409 conflict; configure settings below.
            if "409" not in str(exc):
                raise
            result = {}
        settings = {
            "filterableAttributes": FILTERABLE,
            "searchableAttributes": SEARCHABLE,
            "sortableAttributes": ["deadline", "created_at"],
        }
        self._request("PATCH", f"/indexes/{INDEX_UID}/settings", settings)
        return result

    @staticmethod
    def document_for(opportunity: Opportunity) -> dict[str, Any]:
        if opportunity.publication_status != "published" or opportunity.archived_at is not None:
            raise ValueError("Only published, non-archived opportunities may enter the public index.")
        return {
            "id": str(opportunity.id),
            "title": opportunity.title,
            "provider_name": opportunity.provider_name,
            "slug": opportunity.slug,
            "kind": opportunity.kind,
            "subcategory": opportunity.subcategory,
            "country_code": opportunity.country_code,
            "city": opportunity.city,
            "description": opportunity.description,
            "degree_level": opportunity.degree_level,
            "field_of_study": opportunity.field_of_study or [],
            "required_skills": opportunity.required_skills or [],
            "funding_type": opportunity.funding_type,
            "employment_type": opportunity.employment_type,
            "work_arrangement": opportunity.work_arrangement,
            "visa_sponsorship": opportunity.visa_sponsorship,
            "application_fee_status": opportunity.application_fee_status,
            "compensation_status": opportunity.compensation_status,
            "ielts_not_required": opportunity.ielts_not_required,
            "entrance_exam_required": opportunity.entrance_exam_required,
            "english_taught": opportunity.english_taught,
            "tuition_status": opportunity.tuition_status,
            "deadline": opportunity.deadline.isoformat() if opportunity.deadline else None,
            "created_at": opportunity.created_at.isoformat(),
            "status": opportunity.status,
            "publication_status": opportunity.publication_status,
        }

    def upsert_published(self, opportunity: Opportunity) -> Any:
        document = self.document_for(opportunity)
        return self._request(
            "POST",
            f"/indexes/{INDEX_UID}/documents",
            [document],
        )

    def delete_opportunity(self, opportunity_id: UUID | str) -> Any:
        return self._request("DELETE", f"/indexes/{INDEX_UID}/documents/{opportunity_id}")

    def search_public(self, query: str, *, filters: list[str] | None = None, page: int = 1, page_size: int = 20) -> dict[str, Any]:
        clauses = ['publication_status = "published"', 'status != "expired"']
        clauses.extend(filters or [])
        result = self._request(
            "POST",
            f"/indexes/{INDEX_UID}/search",
            {
                "q": query,
                "filter": " AND ".join(clauses),
                "limit": page_size,
                "offset": (page - 1) * page_size,
                "sort": ["deadline:asc"],
            },
        )
        return {
            "ids": [hit["id"] for hit in result.get("hits", []) if hit.get("publication_status") == "published"],
            "total": result.get("estimatedTotalHits", result.get("totalHits", 0)),
        }


def hydrate_public_results(db: Session, ids: list[str]) -> list[Opportunity]:
    """Hydrate in index order but recheck visibility in PostgreSQL, the source of truth."""
    if not ids:
        return []
    rows = db.query(Opportunity).filter(
        Opportunity.id.in_(ids),
        Opportunity.publication_status == "published",
        Opportunity.archived_at.is_(None),
    ).all()
    by_id = {str(row.id): row for row in rows}
    return [by_id[identifier] for identifier in ids if identifier in by_id]
