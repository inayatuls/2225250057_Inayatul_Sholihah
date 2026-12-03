from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent

DEV_JWT_SECRET = "dev-secret-ganti-di-produksi-minimal-32-karakter"
# Nilai contoh yang tidak boleh dipakai di produksi (bawaan kode & .env.example)
_WEAK_SECRETS = {DEV_JWT_SECRET, "ganti-dengan-string-acak-panjang", ""}
# Parameter URL gaya libpq (Neon) yang tidak dikenal asyncpg → diterjemahkan ke connect_args
_LIBPQ_ONLY_PARAMS = {"sslmode", "channel_binding"}


class ProductionConfigError(RuntimeError):
    """Konfigurasi produksi tidak aman. Pesan hanya menyebut NAMA variabel, tidak pernah nilainya."""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    app_env: str = "development"  # "production" di Render
    database_url: str = f"sqlite+aiosqlite:///{(BACKEND_DIR / 'dev.db').as_posix()}"
    jwt_secret: str = DEV_JWT_SECRET
    jwt_access_ttl_min: int = 15
    jwt_refresh_ttl_days: int = 7
    cors_origins: str = "http://localhost:5173"
    cookie_secure: bool = False
    # Pembatas login berlapis (lihat core/ratelimit.py LoginGuard). Gagal = kata sandi/akun salah.
    login_fails_per_account_ip: int = 5  # per 5 menit, untuk satu akun dari satu IP
    login_fails_per_account_hour: int = 20  # per jam, untuk satu akun dari IP mana pun
    login_fails_per_ip_15min: int = 50  # per 15 menit, dari satu IP untuk akun apa pun
    login_ip_attempts_per_min: int = 120  # semua percobaan (berhasil/gagal) per menit dari satu IP
    frontend_dist: Path = ROOT_DIR / "frontend" / "dist"
    # Asisten tanya-jawab (Groq). Kunci HANYA di backend/.env atau env hosting — jangan pernah di kode/git.
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    assistant_rate_per_min: int = 12
    # Diisi otomatis "1" oleh Vercel saat build & runtime (jangan diisi manual)
    vercel: str = ""

    @model_validator(mode="after")
    def _production_defaults(self) -> "Settings":
        # Di produksi (HTTPS) cookie refresh selalu Secure, apa pun isi COOKIE_SECURE
        if self.is_production:
            self.cookie_secure = True
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() in ("production", "prod")

    @property
    def is_serverless(self) -> bool:
        """Berjalan sebagai Vercel Function (instance bisa dibekukan/dibuat ulang kapan saja)."""
        return self.vercel.strip() == "1"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def sqlalchemy_url(self) -> str:
        """DATABASE_URL yang siap dipakai SQLAlchemy async.

        Neon/Render memberi `postgres://` atau `postgresql://...?sslmode=require&channel_binding=require`.
        Itu diubah ke driver `postgresql+asyncpg://` dan parameter khusus libpq dibuang (diganti connect_args).
        """
        url = self.database_url.strip()
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                url = "postgresql+asyncpg://" + url[len(prefix) :]
                break
        if not url.startswith("postgresql+asyncpg://"):
            return url
        parts = urlsplit(url)
        query = [(k, v) for k, v in parse_qsl(parts.query) if k not in _LIBPQ_ONLY_PARAMS]
        if self._uses_pooler:
            # PgBouncer (mode transaksi) tidak mendukung prepared statement yang di-cache
            query.append(("prepared_statement_cache_size", "0"))
        return urlunsplit(parts._replace(query=urlencode(query)))

    @property
    def db_connect_args(self) -> dict[str, Any]:
        """Argumen koneksi tambahan untuk asyncpg (SSL Neon, PgBouncer)."""
        if not self.sqlalchemy_url.startswith("postgresql+asyncpg://"):
            return {}
        args: dict[str, Any] = {}
        sslmode = dict(parse_qsl(urlsplit(self.database_url.strip()).query)).get("sslmode", "")
        if sslmode and sslmode != "disable":
            args["ssl"] = "require" if sslmode in ("require", "prefer", "allow") else sslmode
        if self._uses_pooler:
            args["statement_cache_size"] = 0
        return args

    @property
    def _uses_pooler(self) -> bool:
        return "-pooler." in (urlsplit(self.database_url.strip()).hostname or "")

    def production_problems(self) -> list[str]:
        """Daftar masalah konfigurasi produksi (nama variabel saja, tanpa nilai rahasia)."""
        if not self.is_production:
            return []
        problems = []
        if self.jwt_secret in _WEAK_SECRETS or len(self.jwt_secret) < 32:
            problems.append("JWT_SECRET harus diisi nilai acak yang kuat (minimal 32 karakter), bukan nilai contoh.")
        if self.sqlalchemy_url.startswith("sqlite"):
            problems.append("DATABASE_URL harus PostgreSQL di produksi (SQLite akan hilang saat redeploy).")
        if "*" in self.cors_list:
            problems.append("CORS_ORIGINS tidak boleh '*' karena cookie login dikirim bersama permintaan.")
        return problems


@lru_cache
def get_settings() -> Settings:
    return Settings()
