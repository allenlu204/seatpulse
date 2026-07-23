"""
Tests for Task B (URL normalization) and Task C (CORS parsing).
These tests import the pure functions directly and do not require a running server.
"""
import pytest

from app.config import normalize_database_url, Settings


# ---------------------------------------------------------------------------
# Task B — Database URL normalization
# ---------------------------------------------------------------------------

class TestNormalizeDatabaseUrl:
    def test_postgresql_passthrough(self):
        assert normalize_database_url("postgresql://user:pass@host:5432/db") == \
               "postgresql://user:pass@host:5432/db"

    def test_postgresql_psycopg2_passthrough(self):
        assert normalize_database_url("postgresql+psycopg2://user:pass@host:5432/db") == \
               "postgresql+psycopg2://user:pass@host:5432/db"

    def test_postgres_normalized(self):
        result = normalize_database_url("postgres://user:pass@host:5432/db")
        assert result == "postgresql://user:pass@host:5432/db"
        assert result.startswith("postgresql://")

    def test_postgres_preserves_credentials(self):
        url = "postgres://myuser:s3cret@render-host:5432/mydb"
        result = normalize_database_url(url)
        assert result == "postgresql://myuser:s3cret@render-host:5432/mydb"

    def test_unrelated_scheme_unchanged(self):
        url = "sqlite:///local.db"
        assert normalize_database_url(url) == url

    def test_redis_scheme_unchanged(self):
        url = "redis://localhost:6379/0"
        assert normalize_database_url(url) == url

    def test_normalization_applied_by_settings_validator(self, monkeypatch):
        monkeypatch.setenv("DATABASE_URL", "postgres://u:p@host:5432/db")
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        s = Settings()
        assert s.database_url.startswith("postgresql://")
        assert not s.database_url.startswith("postgres://")


# ---------------------------------------------------------------------------
# Task C — CORS origin parsing
# ---------------------------------------------------------------------------

class TestAllowedOriginsParsing:
    def _make_settings(self, monkeypatch, origins_str: str) -> Settings:
        monkeypatch.setenv("ALLOWED_ORIGINS", origins_str)
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        return Settings()

    def test_comma_separated_origins(self, monkeypatch):
        s = self._make_settings(
            monkeypatch,
            "https://app.example.com,http://localhost:5173"
        )
        assert "https://app.example.com" in s.allowed_origins
        assert "http://localhost:5173" in s.allowed_origins

    def test_whitespace_trimmed(self, monkeypatch):
        s = self._make_settings(
            monkeypatch,
            "  https://app.example.com ,  http://localhost:5173  "
        )
        assert "https://app.example.com" in s.allowed_origins
        assert "http://localhost:5173" in s.allowed_origins

    def test_blank_values_removed(self, monkeypatch):
        s = self._make_settings(monkeypatch, "https://app.example.com,,http://localhost:5173,")
        assert "" not in s.allowed_origins
        assert len(s.allowed_origins) == 2

    def test_default_includes_localhost(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
        s = Settings()
        assert "http://localhost:5173" in s.allowed_origins
        assert "http://localhost:5174" in s.allowed_origins
        assert "http://127.0.0.1:5173" in s.allowed_origins

    def test_wildcard_rejected_in_demo_mode(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.setenv("PUBLIC_DEMO_MODE", "true")
        monkeypatch.setenv("ALLOWED_ORIGINS", "*")
        with pytest.raises(Exception, match="Wildcard"):
            Settings()

    def test_wildcard_allowed_in_dev_mode(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.setenv("PUBLIC_DEMO_MODE", "false")
        monkeypatch.setenv("ALLOWED_ORIGINS", "*")
        s = Settings()
        assert "*" in s.allowed_origins


# ---------------------------------------------------------------------------
# Demo mode settings defaults
# ---------------------------------------------------------------------------

class TestDemoModeDefaults:
    def _settings(self, monkeypatch) -> Settings:
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.delenv("PUBLIC_DEMO_MODE", raising=False)
        monkeypatch.delenv("ADMIN_MUTATIONS_ENABLED", raising=False)
        monkeypatch.delenv("LEGACY_ID_CANCEL_ENABLED", raising=False)
        return Settings()

    def test_public_demo_mode_default_false(self, monkeypatch):
        assert self._settings(monkeypatch).public_demo_mode is False

    def test_admin_mutations_enabled_default_true(self, monkeypatch):
        assert self._settings(monkeypatch).admin_mutations_enabled is True

    def test_legacy_id_cancel_enabled_default_true(self, monkeypatch):
        assert self._settings(monkeypatch).legacy_id_cancel_enabled is True

    def test_rate_limit_disabled_by_default(self, monkeypatch):
        assert self._settings(monkeypatch).rate_limit_enabled is False

    def test_rate_limit_secret_required_in_demo_mode(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.setenv("PUBLIC_DEMO_MODE", "true")
        monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
        monkeypatch.delenv("RATE_LIMIT_SECRET", raising=False)
        with pytest.raises(Exception, match="RATE_LIMIT_SECRET"):
            Settings()

    def test_rate_limit_secret_not_required_outside_demo(self, monkeypatch):
        monkeypatch.setenv("JWT_SECRET_KEY", "a" * 32)
        monkeypatch.setenv("PUBLIC_DEMO_MODE", "false")
        monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
        monkeypatch.delenv("RATE_LIMIT_SECRET", raising=False)
        s = Settings()
        assert s.rate_limit_secret is None
