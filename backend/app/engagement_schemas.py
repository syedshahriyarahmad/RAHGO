from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


class OpportunityReportCreate(BaseModel):
    report_type: Literal["incorrect_information","expired_deadline","broken_application_link","eligibility_error","duplicate","fraud_or_scam","other"]
    description: str = Field(min_length=10, max_length=3000)
