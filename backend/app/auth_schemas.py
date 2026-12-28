from pydantic import BaseModel, EmailStr, Field, SecretStr, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=180)
    email: EmailStr
    password: SecretStr
    password_confirmation: SecretStr
    terms_accepted: bool
    privacy_accepted: bool
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    preferred_language: str = Field(default="en", min_length=2, max_length=10)

    @field_validator("full_name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Enter your full name.")
        return cleaned


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^[0-9]{6}$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: SecretStr


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    new_password: SecretStr
    password_confirmation: SecretStr


class UserSummary(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    country_code: str | None = None
    preferred_language: str


class ResendVerificationRequest(BaseModel):
    email: EmailStr
