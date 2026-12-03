"""Pembatas login berlapis: satu kelas dengan satu IP sekolah tidak saling mengunci, brute force tetap ditahan."""

import pytest
from httpx import AsyncClient

from app.core import ratelimit
from app.core.config import get_settings

API = "/api/v1"
SCHOOL_IP = "198.51.100.20"  # IP publik sekolah (NAT) yang dipakai seluruh kelas
PASSWORD = "rahasia1"


@pytest.fixture(autouse=True)
def behind_vercel(monkeypatch: pytest.MonkeyPatch) -> None:
    # Mode Vercel: IP pengunjung dibaca dari X-Forwarded-For (ditimpa Vercel), sehingga tes bisa memilih IP
    monkeypatch.setattr(get_settings(), "vercel", "1")


async def make_students(c: AsyncClient, n: int, prefix: str = "siswa") -> list[str]:
    names = [f"{prefix}{i:02d}" for i in range(n)]
    for name in names:
        r = await c.post(
            f"{API}/auth/register/student", json={"display_name": name, "username": name, "password": PASSWORD}
        )
        assert r.status_code == 201, r.text
    return names


async def login(c: AsyncClient, username: str, password: str = PASSWORD, ip: str = SCHOOL_IP) -> int:
    r = await c.post(
        f"{API}/auth/login", json={"identifier": username, "password": password}, headers={"X-Forwarded-For": ip}
    )
    return r.status_code


async def test_whole_class_logs_in_from_one_school_ip(client: AsyncClient) -> None:
    names = await make_students(client, 32)
    assert [await login(client, n) for n in names] == [200] * 32


async def test_one_student_typos_do_not_lock_classmates(client: AsyncClient) -> None:
    raka, sari, budi = await make_students(client, 3)
    assert [await login(client, raka, "salah-salah") for _ in range(5)] == [401] * 5
    # Raka tertahan, bahkan dengan kata sandi benar (tebakan tidak bisa dilanjutkan)
    assert await login(client, raka) == 429
    # Teman sekelas dari IP sekolah yang sama tetap bisa masuk
    assert await login(client, sari) == 200
    assert await login(client, budi) == 200


async def test_lock_is_released_after_the_window(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    (raka,) = await make_students(client, 1)
    now = [1000.0]
    monkeypatch.setattr(ratelimit.time, "monotonic", lambda: now[0])
    for _ in range(5):
        assert await login(client, raka, "salah-salah") == 401
    assert await login(client, raka) == 429
    now[0] += 301  # lewat jendela 5 menit akun+IP
    assert await login(client, raka) == 200


async def test_successful_login_forgives_earlier_typos(client: AsyncClient) -> None:
    (raka,) = await make_students(client, 1)
    for _ in range(4):
        assert await login(client, raka, "salah-salah") == 401
    assert await login(client, raka) == 200
    assert [await login(client, raka, "salah-salah") for _ in range(4)] == [401] * 4  # hitungan mulai dari nol


async def test_distributed_brute_force_on_one_account_is_stopped(client: AsyncClient) -> None:
    (target,) = await make_students(client, 1)
    codes = [await login(client, target, f"tebakan{i}", ip=f"203.0.113.{i}") for i in range(21)]
    assert codes[:20] == [401] * 20
    assert codes[20] == 429  # batas per akun (20/jam) berlaku walau IP selalu berganti
    assert await login(client, target, ip="203.0.113.250") == 429  # sandi benar pun ditahan
    # Akun lain tidak terdampak
    (other,) = await make_students(client, 1, prefix="lain")
    assert await login(client, other, ip="203.0.113.250") == 200


async def test_guessing_many_accounts_from_one_ip_is_stopped(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "login_fails_per_ip_15min", 6)
    attacker = "192.0.2.66"
    codes = [await login(client, f"korban{i}", "tebakan", ip=attacker) for i in range(7)]
    assert codes == [401] * 6 + [429]
    # Sekolah lain (IP berbeda) tidak terdampak
    (siswa,) = await make_students(client, 1)
    assert await login(client, siswa, ip=SCHOOL_IP) == 200


async def test_request_flood_from_one_ip_is_capped(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "login_ip_attempts_per_min", 3)
    (siswa,) = await make_students(client, 1)
    assert [await login(client, siswa) for _ in range(4)] == [200, 200, 200, 429]


async def test_identifier_case_and_spaces_share_one_counter(client: AsyncClient) -> None:
    (raka,) = await make_students(client, 1)
    variants = [raka, raka.upper(), f"  {raka} ", raka.title(), raka]
    assert [await login(client, v, "salah-salah") for v in variants] == [401] * 5
    assert await login(client, raka.upper()) == 429


def test_limiter_does_not_keep_empty_keys() -> None:
    lim = ratelimit.RateLimiter()
    lim.record("x")
    assert lim.count("x", window_s=-1) == 0  # semua kedaluwarsa
    assert "x" not in lim._hits
