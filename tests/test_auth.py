"""
Prompt 19E.1 — JWT membership foundation tests.

Covers:
 1. Password hashing
 2. Registration (happy path, validation, duplicates, DB storage)
 3. Concurrent duplicate registration
 4. Login
 5. JWT claims and rejection cases
 6. GET /auth/me
 7. JWT secret key configuration validation
"""

import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from pydantic import ValidationError

import jwt
import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

import app.services.auth as auth_svc
from app.config import Settings, _validate_jwt_secret_value, settings
from app.db import engine
from app.models.user import User


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _unique_email() -> str:
    return f"test_{uuid4().hex[:8]}@example.com"


def _register(client: TestClient, email: str, password: str = "validpass1"):
    return client.post("/auth/register", json={"email": email, "password": password})


def _login(client: TestClient, email: str, password: str = "validpass1"):
    return client.post("/auth/login", json={"email": email, "password": password})


def _cleanup_user(email: str) -> None:
    with Session(engine) as db:
        normalized = email.strip().casefold()
        db.query(User).filter(User.email == normalized).delete()
        db.commit()


# ---------------------------------------------------------------------------
# 1. Password hashing
# ---------------------------------------------------------------------------


def test_hash_is_not_plaintext():
    h = auth_svc.hash_password("secret123")
    assert h != "secret123"
    assert len(h) > 20


def test_correct_password_verifies():
    h = auth_svc.hash_password("correct-horse-battery")
    assert auth_svc.verify_password("correct-horse-battery", h) is True


def test_wrong_password_fails():
    h = auth_svc.hash_password("correct-horse-battery")
    assert auth_svc.verify_password("wrong-password", h) is False


# ---------------------------------------------------------------------------
# 2. Registration
# ---------------------------------------------------------------------------


def test_register_returns_201(client: TestClient):
    email = _unique_email()
    try:
        resp = _register(client, email)
        assert resp.status_code == 201
        data = resp.json()
        assert data["email"] == email.casefold()
        assert data["is_active"] is True
        assert "id" in data
        assert "created_at" in data
    finally:
        _cleanup_user(email)


def test_register_does_not_expose_password_hash(client: TestClient):
    email = _unique_email()
    try:
        resp = _register(client, email)
        assert resp.status_code == 201
        body = resp.json()
        assert "password" not in body
        assert "password_hash" not in body
    finally:
        _cleanup_user(email)


def test_register_normalizes_email(client: TestClient):
    raw_email = "  User.Test@Example.COM  "
    normalized = raw_email.strip().casefold()
    try:
        resp = _register(client, raw_email.strip())
        assert resp.status_code == 201
        assert resp.json()["email"] == normalized
    finally:
        _cleanup_user(normalized)


def test_register_duplicate_email_returns_409(client: TestClient):
    email = _unique_email()
    try:
        r1 = _register(client, email)
        assert r1.status_code == 201
        r2 = _register(client, email)
        assert r2.status_code == 409
    finally:
        _cleanup_user(email)


def test_register_mixed_case_duplicate_returns_409(client: TestClient):
    base = _unique_email()
    upper = base.upper()
    try:
        r1 = _register(client, base)
        assert r1.status_code == 201
        r2 = _register(client, upper)
        assert r2.status_code == 409
    finally:
        _cleanup_user(base)


def test_register_invalid_email_returns_422(client: TestClient):
    resp = _register(client, "not-an-email")
    assert resp.status_code == 422


def test_register_short_password_returns_422(client: TestClient):
    resp = _register(client, _unique_email(), password="short")
    assert resp.status_code == 422


def test_register_oversized_password_returns_422(client: TestClient):
    resp = _register(client, _unique_email(), password="x" * 129)
    assert resp.status_code == 422


def test_register_stores_hash_not_plaintext(client: TestClient):
    email = _unique_email()
    password = "validpass1"
    try:
        resp = _register(client, email, password)
        assert resp.status_code == 201
        with Session(engine) as db:
            user = db.query(User).filter(User.email == email).first()
        assert user is not None
        assert user.password_hash != password
        assert len(user.password_hash) > 20
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 3. Concurrent duplicate registration
# ---------------------------------------------------------------------------


def test_concurrent_duplicate_registration(client: TestClient):
    email = f"concurrent_{uuid4().hex[:8]}@example.com"
    n_requests = 15

    def do_register():
        return client.post(
            "/auth/register",
            json={"email": email, "password": "validpass1"},
        )

    try:
        with ThreadPoolExecutor(max_workers=n_requests) as pool:
            futures = [pool.submit(do_register) for _ in range(n_requests)]
            results = [f.result() for f in as_completed(futures)]

        status_codes = [r.status_code for r in results]
        successes = status_codes.count(201)
        conflicts = status_codes.count(409)
        unexpected = [s for s in status_codes if s not in (201, 409)]

        assert successes == 1, f"Expected exactly 1 success, got {successes}"
        assert conflicts == n_requests - 1, f"Expected {n_requests - 1} conflicts, got {conflicts}"
        assert not unexpected, f"Unexpected status codes: {unexpected}"

        with Session(engine) as db:
            row_count = db.query(User).filter(User.email == email).count()
        assert row_count == 1, f"Expected 1 user row, found {row_count}"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 4. Login
# ---------------------------------------------------------------------------


def test_login_valid_credentials_returns_token(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        resp = _login(client, email)
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert isinstance(data["expires_in"], int)
        assert data["expires_in"] > 0
    finally:
        _cleanup_user(email)


def test_login_wrong_password_returns_generic_401(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        resp = _login(client, email, password="wrongpassword")
        assert resp.status_code == 401
        assert resp.json()["detail"] == "Invalid email or password"
        assert "WWW-Authenticate" in resp.headers
    finally:
        _cleanup_user(email)


def test_login_unknown_email_returns_same_401(client: TestClient):
    resp = _login(client, "nobody@example.com")
    assert resp.status_code == 401
    assert resp.json()["detail"] == "Invalid email or password"
    assert "WWW-Authenticate" in resp.headers


def test_login_inactive_user_returns_401(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        with Session(engine) as db:
            user = db.query(User).filter(User.email == email).first()
            user.is_active = False
            db.commit()
        resp = _login(client, email)
        assert resp.status_code == 401
    finally:
        _cleanup_user(email)


def test_login_response_does_not_expose_password(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        resp = _login(client, email)
        assert resp.status_code == 200
        body = resp.json()
        assert "password" not in body
        assert "password_hash" not in body
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 5. JWT claims and rejection
# ---------------------------------------------------------------------------


def _make_token(**overrides) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(uuid4()),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=30),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
    }
    payload.update(overrides)
    return jwt.encode(payload, settings.jwt_secret_key.get_secret_value(), algorithm=settings.jwt_algorithm)


def test_jwt_required_claims_present(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        resp = _login(client, email)
        token = resp.json()["access_token"]
        payload = jwt.decode(
            token,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
        )
        for claim in ("sub", "type", "iat", "exp", "iss", "aud"):
            assert claim in payload, f"Missing claim: {claim}"
        assert payload["type"] == "access"
        assert payload["iss"] == settings.jwt_issuer
        assert payload["aud"] == settings.jwt_audience
    finally:
        _cleanup_user(email)


def test_jwt_exp_is_in_future(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        resp = _login(client, email)
        token = resp.json()["access_token"]
        payload = jwt.decode(
            token,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
        )
        assert payload["exp"] > time.time()
    finally:
        _cleanup_user(email)


def test_expired_token_rejected(client: TestClient):
    token = _make_token(exp=datetime.now(timezone.utc) - timedelta(seconds=1))
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_wrong_signature_rejected(client: TestClient):
    # Use a 32+ byte key that is different from the configured secret
    wrong_key = "a-wrong-signing-key-that-is-long-enough-for-hmac!"
    token = jwt.encode(
        {
            "sub": str(uuid4()),
            "type": "access",
            "iat": datetime.now(timezone.utc),
            "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
            "iss": settings.jwt_issuer,
            "aud": settings.jwt_audience,
        },
        wrong_key,
        algorithm=settings.jwt_algorithm,
    )
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_wrong_issuer_rejected(client: TestClient):
    token = _make_token(iss="not-seatpulse")
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_wrong_audience_rejected(client: TestClient):
    token = jwt.encode(
        {
            "sub": str(uuid4()),
            "type": "access",
            "iat": datetime.now(timezone.utc),
            "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
            "iss": settings.jwt_issuer,
            "aud": "wrong-audience",
        },
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_wrong_token_type_rejected(client: TestClient):
    token = _make_token(type="refresh")
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_invalid_sub_uuid_rejected(client: TestClient):
    token = _make_token(sub="not-a-uuid")
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


# ---------------------------------------------------------------------------
# 6. GET /auth/me
# ---------------------------------------------------------------------------


def test_me_returns_current_user(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        token = _login(client, email).json()["access_token"]
        resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["email"] == email.casefold()
        assert data["is_active"] is True
    finally:
        _cleanup_user(email)


def test_me_missing_token_returns_401(client: TestClient):
    resp = client.get("/auth/me")
    assert resp.status_code == 401


def test_me_malformed_token_returns_401(client: TestClient):
    resp = client.get("/auth/me", headers={"Authorization": "Bearer not.a.jwt"})
    assert resp.status_code == 401


def test_me_deleted_user_returns_401(client: TestClient):
    email = _unique_email()
    _register(client, email)
    token = _login(client, email).json()["access_token"]
    # Delete the user from DB
    with Session(engine) as db:
        db.query(User).filter(User.email == email).delete()
        db.commit()
    resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_me_inactive_user_returns_403(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        token = _login(client, email).json()["access_token"]
        with Session(engine) as db:
            user = db.query(User).filter(User.email == email).first()
            user.is_active = False
            db.commit()
        resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 403
    finally:
        _cleanup_user(email)


def test_me_does_not_expose_password_hash(client: TestClient):
    email = _unique_email()
    try:
        _register(client, email)
        token = _login(client, email).json()["access_token"]
        resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        body = resp.json()
        assert "password_hash" not in body
        assert "password" not in body
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 7. JWT secret key configuration validation
# ---------------------------------------------------------------------------


def test_missing_jwt_secret_rejected(monkeypatch):
    """Required SecretStr field with no default raises ValidationError when absent."""
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_empty_jwt_secret_rejected():
    with pytest.raises(ValueError, match="empty"):
        _validate_jwt_secret_value("")


def test_whitespace_jwt_secret_rejected():
    with pytest.raises(ValueError, match="empty"):
        _validate_jwt_secret_value("   ")


def test_placeholder_jwt_secret_rejected():
    with pytest.raises(ValueError, match="placeholder"):
        _validate_jwt_secret_value("REPLACE_WITH_A_STRONG_RANDOM_SECRET")


def test_short_jwt_secret_rejected():
    with pytest.raises(ValueError, match="32"):
        _validate_jwt_secret_value("x" * 31)


def test_valid_jwt_secret_accepted():
    # Exactly 32 bytes — minimum allowed
    _validate_jwt_secret_value("x" * 32)
    # Well above minimum
    _validate_jwt_secret_value("a-sufficiently-long-secret-for-hmac-sha256-signing!")


def test_token_creation_and_validation_still_work():
    uid = str(uuid4())
    token, expires_in = auth_svc.create_access_token(uid)
    assert isinstance(token, str)
    assert expires_in > 0
    payload = auth_svc.decode_access_token(token)
    assert payload["sub"] == uid
    assert payload["type"] == "access"
