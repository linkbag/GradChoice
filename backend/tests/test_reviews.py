import uuid

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session


@pytest.fixture
def reviewers(monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "local-review-test")
    from app.database import Base
    from app.models import Comment, CommentVote, Rating, RatingVote, Supervisor, User

    engine = create_engine("sqlite://")
    models = (User, Supervisor, Rating, RatingVote, Comment, CommentVote)
    Base.metadata.create_all(engine, tables=[model.__table__ for model in models])
    with Session(engine) as db:
        users = [User(email=f"review{i}@example.com", hashed_password="fixture") for i in range(4)]
        supervisor = Supervisor(name="Tutor", school_code="", school_name="School", department="Math", province="")
        db.add_all([supervisor, *users])
        db.commit()
        yield db, supervisor, users
    engine.dispose()


def test_reported_income_persists_and_only_appears_to_its_author(reviewers):
    from app.api.ratings import create_rating, get_supervisor_ratings
    from app.models import Rating
    from app.schemas.rating import RatingCreate
    from app.services.analytics import _average_reported_income

    db, supervisor, users = reviewers
    for user, income, expected in zip(users, (None, 0, 72_000, 108_000), (None, None, None, 60_000)):
        result = create_rating(RatingCreate(supervisor_id=supervisor.id, overall_score=4, first_year_income=income), user, db)
        assert result.first_year_income == income
        db.expire_all()
        assert db.get(Rating, result.id).first_year_income == income
        assert _average_reported_income(db, supervisor.id) == expected

    for viewer in (None, users[0], users[2]):
        results = get_supervisor_ratings(supervisor.id, 1, 20, db, viewer)
        for item in results.items:
            expected = db.get(Rating, item.id).first_year_income if viewer and item.user_id == viewer.id else None
            assert item.first_year_income == expected


def test_rating_validation_applies_to_creation_and_edits():
    from app.schemas.rating import RatingCreate, RatingUpdate

    supervisor_id = uuid.uuid4()
    assert RatingCreate(supervisor_id=supervisor_id, overall_score="4.5").overall_score == 4.5
    for invalid in ("unselected", 0, 6):
        with pytest.raises(ValidationError):
            RatingCreate(supervisor_id=supervisor_id, overall_score=invalid)
        with pytest.raises(ValidationError):
            RatingUpdate(score_academic=invalid)
    for invalid_income in (-1, 2.5, 2**31):
        with pytest.raises(ValidationError):
            RatingCreate(supervisor_id=supervisor_id, overall_score=4, first_year_income=invalid_income)


def test_anonymous_comments_and_replies_mask_the_account_id(reviewers):
    from app.api.comments import create_comment, get_comment
    from app.schemas.comment import CommentCreate

    db, supervisor, users = reviewers
    top = create_comment(CommentCreate(supervisor_id=supervisor.id, content="Private author", is_anonymous=True), users[0], db)
    create_comment(CommentCreate(supervisor_id=supervisor.id, parent_comment_id=top.id, content="Private reply", is_anonymous=True), users[1], db)
    for viewer in (None, users[2]):
        public = get_comment(top.id, db, viewer)
        for item in (public, public.replies[0]):
            assert item.is_anonymous
            assert item.author.id == item.user_id == uuid.UUID(int=0)
