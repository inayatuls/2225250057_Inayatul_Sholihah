"""Profil siswa: edit profil, avatar, unggah foto (validasi & hak akses), preferensi audio."""

import struct
import zlib

import pytest
from httpx import AsyncClient

from app.services.profile import PhotoError, inspect_image, normalize_preferences, validate_photo
from tests.conftest import register_student, register_teacher

API = "/api/v1"


# ------------------------------------------------------------ pembuat gambar uji (tanpa pustaka gambar)


def png_bytes(w: int = 64, h: int = 64) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + b"\x7f\x68\xdc" * w for _ in range(h))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def webp_vp8x(w: int = 256, h: int = 256) -> bytes:
    payload = (
        b"VP8X"
        + struct.pack("<I", 10)
        + b"\x00\x00\x00\x00"
        + (w - 1).to_bytes(3, "little")
        + (h - 1).to_bytes(3, "little")
    )
    return b"RIFF" + struct.pack("<I", 4 + len(payload)) + b"WEBP" + payload


def jpeg_bytes(w: int = 128, h: int = 96) -> bytes:
    app0 = b"\xff\xe0" + struct.pack(">H", 16) + b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    sof0 = b"\xff\xc0" + struct.pack(">HBHHB", 17, 8, h, w, 3) + b"\x01\x11\x00\x02\x11\x00\x03\x11\x00"
    return b"\xff\xd8" + app0 + sof0 + b"\xff\xd9"


# ------------------------------------------------------------ fungsi murni


def test_inspect_image_reads_real_type_and_size() -> None:
    assert inspect_image(png_bytes(64, 48)).__dict__ == {"mime": "image/png", "width": 64, "height": 48}
    assert inspect_image(webp_vp8x(256, 200)).__dict__ == {"mime": "image/webp", "width": 256, "height": 200}
    assert inspect_image(jpeg_bytes(128, 96)).__dict__ == {"mime": "image/jpeg", "width": 128, "height": 96}
    assert inspect_image(b"<svg xmlns='http://www.w3.org/2000/svg'></svg>") is None
    assert inspect_image(b"MZ\x90\x00 bukan gambar") is None


@pytest.mark.parametrize(
    ("data", "mime", "msg"),
    [
        (b"<script>alert(1)</script>", "image/png", "bukan gambar"),
        (png_bytes(), "image/svg+xml", "PNG, JPG, atau WebP"),
        (png_bytes(), "image/jpeg", "tidak sesuai"),
        (png_bytes(8, 8), "image/png", "antara 32 dan 1024"),
        (webp_vp8x(2000, 2000), "image/webp", "antara 32 dan 1024"),
        (b"", "image/png", "kosong"),
    ],
)
def test_validate_photo_rejects(data: bytes, mime: str, msg: str) -> None:
    with pytest.raises(PhotoError) as e:
        validate_photo(data, mime)
    assert msg in str(e.value)


def test_normalize_preferences_clamps_and_ignores_unknown() -> None:
    p = normalize_preferences(None, {"music_volume": 3, "sfx_volume": -1, "muted": True, "hack": "x"})
    assert p["music_volume"] == 1.0 and p["sfx_volume"] == 0.0 and p["muted"] is True and "hack" not in p
    with pytest.raises(ValueError):
        normalize_preferences(None, {"muted": "ya"})


# ------------------------------------------------------------ API


async def test_edit_profile_and_avatar(client: AsyncClient) -> None:
    h = await register_student(client)
    me = (await client.get(f"{API}/me", headers=h)).json()
    assert me["avatar_kind"] == "character" and me["preferences"]["voice_greeting"] is True
    r = await client.patch(
        f"{API}/me",
        json={
            "full_name": "  Aulia   Rahma ",
            "display_name": "Aulia",
            "gender": "perempuan",
            "avatar_character": "robo",
        },
        headers=h,
    )
    assert r.status_code == 200, r.text
    me = r.json()
    assert (me["full_name"], me["display_name"], me["gender"], me["avatar_character"]) == (
        "Aulia Rahma",
        "Aulia",
        "perempuan",
        "robo",
    )
    assert (await client.patch(f"{API}/me", json={"gender": "lainnya"}, headers=h)).status_code == 422
    assert (await client.patch(f"{API}/me", json={"avatar_character": "../../x"}, headers=h)).status_code == 422
    assert (await client.patch(f"{API}/me", json={"display_name": "   "}, headers=h)).status_code == 422
    # foto belum ada → tidak bisa memilih avatar foto
    assert (await client.patch(f"{API}/me", json={"avatar_kind": "photo"}, headers=h)).status_code == 422
    # gender boleh dikosongkan lagi
    assert (await client.patch(f"{API}/me", json={"gender": None}, headers=h)).json()["gender"] is None


async def test_photo_upload_access_and_delete(client: AsyncClient) -> None:
    s1 = await register_student(client, "aulia")
    s2 = await register_student(client, "budi")
    t1 = await register_teacher(client, "guru1@sekolah.id")
    t2 = await register_teacher(client, "guru2@sekolah.id")
    cls = (await client.post(f"{API}/classes", json={"name": "VIII-A"}, headers=t1)).json()
    await client.post(f"{API}/classes/join", json={"join_code": cls["join_code"]}, headers=s1)

    up = await client.put(f"{API}/me/photo", content=webp_vp8x(), headers={**s1, "Content-Type": "image/webp"})
    assert up.status_code == 200, up.text
    me = up.json()
    assert me["avatar_kind"] == "photo" and me["photo_version"] == 1
    uid = me["id"]

    ok = await client.get(f"{API}/users/{uid}/photo", headers=s1)
    assert ok.status_code == 200 and ok.headers["content-type"] == "image/webp"
    assert "sandbox" in ok.headers["content-security-policy"] and ok.headers["x-content-type-options"] == "nosniff"
    assert (await client.get(f"{API}/users/{uid}/photo", headers=t1)).status_code == 200  # guru kelasnya
    assert (await client.get(f"{API}/users/{uid}/photo", headers=t2)).status_code == 403  # guru lain
    assert (await client.get(f"{API}/users/{uid}/photo", headers=s2)).status_code == 403  # siswa lain
    assert (await client.get(f"{API}/users/{uid}/photo")).status_code == 401  # tanpa login

    # file palsu & terlalu besar ditolak
    fake = await client.put(f"{API}/me/photo", content=b"<html>x</html>", headers={**s1, "Content-Type": "image/png"})
    assert fake.status_code == 422 and fake.json()["detail"]["code"] == "INVALID_PHOTO"
    big = await client.put(f"{API}/me/photo", content=b"\x00" * 1_000_001, headers={**s1, "Content-Type": "image/png"})
    assert big.status_code == 413

    # ganti lalu hapus
    up2 = await client.put(f"{API}/me/photo", content=png_bytes(), headers={**s1, "Content-Type": "image/png"})
    assert up2.json()["photo_version"] == 2
    gone = (await client.delete(f"{API}/me/photo", headers=s1)).json()
    assert gone["avatar_kind"] == "character" and gone["photo_version"] == 0
    assert (await client.get(f"{API}/users/{uid}/photo", headers=s1)).status_code == 404

    # guru melihat info avatar siswa, tanpa gender
    row = (await client.get(f"{API}/teacher/classes/{cls['id']}/students", headers=t1)).json()["students"][0]
    assert "avatar_kind" in row and "gender" not in row


async def test_preferences_saved_and_returned(client: AsyncClient) -> None:
    h = await register_student(client)
    r = await client.put(
        f"{API}/me/preferences", json={"music_enabled": True, "music_volume": 0.2, "muted": True}, headers=h
    )
    assert r.status_code == 200 and r.json()["music_volume"] == 0.2
    me = (await client.get(f"{API}/me", headers=h)).json()
    assert me["preferences"] == {
        "music_enabled": True,
        "music_volume": 0.2,
        "sfx_enabled": True,
        "sfx_volume": 0.5,
        "muted": True,
        "voice_greeting": True,
        "syna_voice": True,
    }
    assert (await client.put(f"{API}/me/preferences", json={"music_volume": 2}, headers=h)).status_code == 422
