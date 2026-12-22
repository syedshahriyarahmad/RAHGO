from typing import Literal
from pydantic import BaseModel, Field


class PushTokenRegister(BaseModel):
    expo_push_token: str = Field(min_length=20, max_length=255)
    platform: Literal["ios","android"]
    device_id: str | None = Field(default=None, max_length=160)
