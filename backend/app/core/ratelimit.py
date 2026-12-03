import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.config import get_settings
from app.core.errors import AppError

TOO_MANY = "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi."


class RateLimiter:
    """Pembatas jendela geser di memori (cukup untuk satu proses server)."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def _recent(self, key: str, window_s: float) -> deque[float]:
        q = self._hits[key]
        now = time.monotonic()
        while q and now - q[0] > window_s:
            q.popleft()
        if not q:
            del self._hits[key]  # jangan menumpuk kunci kosong di memori
            return deque()
        return q

    def count(self, key: str, window_s: float) -> int:
        return len(self._recent(key, window_s))

    def blocked(self, key: str, limit: int, window_s: float) -> bool:
        return self.count(key, window_s) >= limit

    def record(self, key: str) -> None:
        self._hits[key].append(time.monotonic())

    def clear(self, key: str) -> None:
        self._hits.pop(key, None)

    def check(self, key: str, limit: int, window_s: float = 60.0) -> None:
        """Hitung satu percobaan; tolak (429) bila sudah mencapai batas dalam jendela."""
        if self.blocked(key, limit, window_s):
            raise AppError(429, "TOO_MANY_ATTEMPTS", TOO_MANY)
        self.record(key)

    def reset(self) -> None:
        self._hits.clear()


class LoginGuard:
    """Pembatas percobaan login berlapis.

    Siswa satu sekolah sering memakai satu IP publik (NAT), jadi IP saja tidak boleh menjadi kunci utama:
    1. akun + IP   — login GAGAL, mis. 5 / 5 menit; direset saat login berhasil. Salah ketik satu siswa
                     hanya menahan siswa itu di jaringan itu, bukan teman sekelasnya.
    2. akun        — login gagal dari IP mana pun, mis. 20 / jam. Menahan brute force terdistribusi.
    3. IP (gagal)  — login gagal untuk akun apa pun, mis. 50 / 15 menit. Menahan tebak-banyak-akun.
    4. IP (semua)  — semua percobaan, mis. 120 / menit. Menahan banjir permintaan; longgar untuk satu kelas.
    Semua dicek SEBELUM kata sandi diverifikasi, sehingga akun yang tertahan tidak bisa terus ditebak.
    """

    def __init__(self) -> None:
        self.limiter = RateLimiter()

    @staticmethod
    def _keys(identifier: str, ip: str) -> tuple[str, str, str, str]:
        return (f"acct-ip:{identifier}|{ip}", f"acct:{identifier}", f"ip-fail:{ip}", f"ip-all:{ip}")

    def before_attempt(self, identifier: str, ip: str) -> None:
        s = get_settings()
        acct_ip, acct, ip_fail, ip_all = self._keys(identifier, ip)
        lim = self.limiter
        if lim.blocked(ip_all, s.login_ip_attempts_per_min, 60):
            raise AppError(429, "TOO_MANY_ATTEMPTS", TOO_MANY)
        lim.record(ip_all)
        if lim.blocked(acct_ip, s.login_fails_per_account_ip, 300) or lim.blocked(
            acct, s.login_fails_per_account_hour, 3600
        ):
            raise AppError(
                429,
                "TOO_MANY_ATTEMPTS",
                "Terlalu banyak percobaan untuk akun ini. Tunggu beberapa menit, lalu coba lagi. "
                "Lupa kata sandi? Minta gurumu untuk meresetnya.",
            )
        if lim.blocked(ip_fail, s.login_fails_per_ip_15min, 900):
            raise AppError(429, "TOO_MANY_ATTEMPTS", TOO_MANY)

    def failed(self, identifier: str, ip: str) -> None:
        acct_ip, acct, ip_fail, _ = self._keys(identifier, ip)
        for key in (acct_ip, acct, ip_fail):
            self.limiter.record(key)

    def succeeded(self, identifier: str, ip: str) -> None:
        # Salah ketik sebelumnya dimaafkan untuk akun+IP ini; hitungan per-akun & per-IP tetap berjalan
        self.limiter.clear(self._keys(identifier, ip)[0])

    def reset(self) -> None:
        self.limiter.reset()


login_limiter = LoginGuard()


def client_ip(request: Request) -> str:
    """IP pengunjung untuk pembatas percobaan.

    Di Vercel, `X-Forwarded-For` diisi Vercel dari koneksi TCP dan nilai kiriman klien ditimpa, sehingga
    entri pertamanya dapat dipercaya. Di luar Vercel header ini TIDAK dipercaya (mudah dipalsukan);
    yang dipakai alamat koneksi (diisi uvicorn --proxy-headers bila ada proxy tepercaya).
    """
    if get_settings().is_serverless:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "unknown"
