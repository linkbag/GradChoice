import enum
import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr


class VerificationType(str, enum.Enum):
    none = "none"
    email_edu = "email_edu"
    student_id = "student_id"


class UserBase(BaseModel):
    email: EmailStr
    display_name: Optional[str] = None
    bio: Optional[str] = None


class UserCreate(UserBase):
    password: str
    tos_agreed: bool = False
    signup_proof: Optional[uuid.UUID] = None


class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None
    email_notifications_enabled: Optional[bool] = None


class UserPublicProfile(BaseModel):
    id: uuid.UUID
    display_name: Optional[str] = None
    bio: Optional[str] = None
    is_student_verified: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserMe(BaseModel):
    id: uuid.UUID
    email: str
    display_name: Optional[str] = None
    bio: Optional[str] = None
    is_email_verified: bool
    is_student_verified: bool
    verification_type: VerificationType
    school_email: Optional[str] = None
    school_email_verified: bool = False
    email_notifications_enabled: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class RegisterResponse(UserMe):
    access_token: str
    token_type: str = "bearer"


class SendVerificationRequest(BaseModel):
    school_email: EmailStr


class VerifySchoolEmailRequest(BaseModel):
    code: str


class SendSignupVerificationRequest(BaseModel):
    email: EmailStr


class VerifySignupCodeRequest(BaseModel):
    email: EmailStr
    code: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    user_id: Optional[str] = None
