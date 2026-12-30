import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app
from app import auth
from app.auth import open_session
from app.models import User
from app.seed import seed_example
from app.tenancy import UserSession

# In-memory SQLite shared across connections for the lifetime of the test process —
# StaticPool keeps a single connection alive so ":memory:" doesn't vanish between uses.
engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, class_=UserSession, info={"user_id": 1, "is_admin": True}, autoflush=False, autocommit=False)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
    """Mirror app/db.py's listener: SQLite ignores FK constraints (including
    ON DELETE SET NULL) unless enabled per-connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def _override_get_db():
    # Sin usuario, como en producción: lo pone current_user.
    db = TestingSessionLocal()
    db.info.clear()
    try:
        yield db
    finally:
        db.close()


# El coste real solo haría lentos los tests.
auth.SCRYPT_N = 2

app.dependency_overrides[get_db] = _override_get_db


@pytest.fixture(autouse=True)
def reset_db() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        # El usuario 1, el de casi todos los tests, y el 2, que está para no ver nada de él.
        for username in ("ana", "berto"):
            db.add(User(username=username, is_admin=username == "ana"))
        db.flush()
        seed_example(db)
    finally:
        db.close()


def client_of(user_id: int) -> TestClient:
    db = TestingSessionLocal()
    try:
        token = open_session(db, db.get(User, user_id))
        db.commit()
    finally:
        db.close()
    return TestClient(app, headers={"Authorization": f"Bearer {token}"})


@pytest.fixture
def client() -> TestClient:
    return client_of(1)
