import uuid
from datetime import datetime
from typing import Annotated, Literal, Optional
from pydantic import BaseModel, Field

# Inline enum to avoid importing from models (prevents circular imports)
VoteType = Literal["up", "down"]
Score = Annotated[float, Field(ge=1, le=5)]


class RatingDimensions(BaseModel):
    score_academic: Optional[Score] = None
    score_mentoring: Optional[Score] = None
    score_wellbeing: Optional[Score] = None
    score_stipend: Optional[Score] = None
    score_resources: Optional[Score] = None
    score_ethics: Optional[Score] = None


class RatingCreate(RatingDimensions):
    supervisor_id: uuid.UUID
    overall_score: Score
    first_year_income: Optional[int] = Field(default=None, ge=0, le=2_147_483_647)


class RatingUpdate(RatingDimensions):
    overall_score: Optional[Score] = None


class RatingResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    supervisor_id: uuid.UUID
    display_name: Optional[str] = None
    supervisor_name: Optional[str] = None
    is_verified_rating: bool
    overall_score: float
    score_academic: Optional[float] = None
    score_mentoring: Optional[float] = None
    score_wellbeing: Optional[float] = None
    score_stipend: Optional[float] = None
    score_resources: Optional[float] = None
    score_ethics: Optional[float] = None
    first_year_income: Optional[int] = None
    upvotes: int = 0
    downvotes: int = 0
    user_vote: Optional[VoteType] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class RatingListResponse(BaseModel):
    items: list[RatingResponse]
    total: int
    page: int
    page_size: int


class RatingVoteCreate(BaseModel):
    vote_type: VoteType
