from datetime import datetime, timezone

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session


def test_home_counts_include_unrated_schools_and_missing_codes(monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "local-home-counts-test")
    from fastapi import Response
    from app.api.analytics import get_home_counts

    engine = create_engine("sqlite://")
    with Session(engine) as db:
        db.execute(text("CREATE TABLE supervisors (school_name TEXT, school_code TEXT)"))
        db.execute(text("CREATE TABLE ratings (id INTEGER)"))
        response = Response()
        empty = get_home_counts(response, db)
        assert (empty.total_supervisors, empty.total_ratings, empty.total_schools) == (0, 0, 0)
        db.execute(text("""INSERT INTO supervisors VALUES
            ('First', ''), (' First ', '101'), ('Second', ''), ('  ', '')"""))
        db.execute(text("INSERT INTO ratings VALUES (1), (2)"))
        counts = get_home_counts(response, db)
        assert (counts.total_supervisors, counts.total_ratings, counts.total_schools) == (4, 2, 2)
        assert counts.as_of.tzinfo == timezone.utc
        assert empty.as_of <= counts.as_of <= datetime.now(timezone.utc)
        assert "public, s-maxage=900" in response.headers["cache-control"]
