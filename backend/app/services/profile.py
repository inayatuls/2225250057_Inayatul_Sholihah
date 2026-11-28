"""Profil siswa: validasi foto, avatar, gender, dan preferensi audio. Fungsi murni.

Keamanan foto (docs/12):
- Hanya PNG, JPEG, WebP. Jenis ditentukan dari ISI file (magic bytes), bukan nama/ekstensi,
  dan harus cocok dengan Content-Type yang dikirim.
- Ukuran maksimal 1 MB, dimensi 32–1024 px (frontend mengirim 256×256 yang sudah diperkecil
  dan di-encode ulang, sehingga metadata EXIF seperti lokasi GPS ikut terbuang).
- Disimpan di database, disajikan hanya ke pemilik dan guru kelasnya, dengan header aman.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass
from typing import Any

MAX_PHOTO_BYTES = 1_000_000
MIN_DIM = 32
MAX_DIM = 1024
ALLOWED_MIME = ("image/webp", "image/jpeg", "image/png")

AVATAR_CHARACTERS = ("kiko", "bulan", "robo", "tupi", "awan", "titik")
GENDERS = ("perempuan", "laki-laki", "tidak_disebutkan")

DEFAULT_PREFERENCES: dict[str, Any] = {
    "music_enabled": False,
    "music_volume": 0.35,
    "sfx_enabled": True,
    "sfx_volume": 0.5,
    "muted": False,
    "voice_greeting": True,
    # Suara Syna (sapaan & membacakan jawaban di halaman Syna)
    "syna_voice": True,
}


class PhotoError(ValueError):
    """Foto ditolak. Pesan ramah, berbahasa Indonesia."""


@dataclass(frozen=True)
class ImageInfo:
    mime: str
    width: int
    height: int


def _png_info(data: bytes) -> ImageInfo | None:
    if not data.startswith(b"\x89PNG\r\n\x1a\n") or data[12:16] != b"IHDR" or len(data) < 24:
        return None
    w, h = struct.unpack(">II", data[16:24])
    return ImageInfo("image/png", w, h)


def _jpeg_info(data: bytes) -> ImageInfo | None:
    if not data.startswith(b"\xff\xd8\xff"):
        return None
    i = 2
    n = len(data)
    while i + 4 <= n:
        if data[i] != 0xFF:
            return None
        marker = data[i + 1]
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:  # tanpa panjang segmen
            i += 2
            continue
        seg_len = struct.unpack(">H", data[i + 2 : i + 4])[0]
        if seg_len < 2:
            return None
        # SOF0–SOF15 kecuali DHT(C4), JPG(C8), DAC(CC) memuat tinggi & lebar
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            if i + 9 > n:
                return None
            h, w = struct.unpack(">HH", data[i + 5 : i + 9])
            return ImageInfo("image/jpeg", w, h)
        i += 2 + seg_len
    return None


def _webp_info(data: bytes) -> ImageInfo | None:
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return None
    chunk = data[12:16]
    if chunk == b"VP8X":
        w = 1 + int.from_bytes(data[24:27], "little")
        h = 1 + int.from_bytes(data[27:30], "little")
        return ImageInfo("image/webp", w, h)
    if chunk == b"VP8 ":
        if data[23:26] != b"\x9d\x01\x2a":
            return None
        w, h = struct.unpack("<HH", data[26:30])
        return ImageInfo("image/webp", w & 0x3FFF, h & 0x3FFF)
    if chunk == b"VP8L":
        if data[20] != 0x2F:
            return None
        b = data[21:25]
        w = 1 + (((b[1] & 0x3F) << 8) | b[0])
        h = 1 + (((b[3] & 0x0F) << 10) | (b[2] << 2) | ((b[1] & 0xC0) >> 6))
        return ImageInfo("image/webp", w, h)
    return None


def inspect_image(data: bytes) -> ImageInfo | None:
    """Kenali jenis & dimensi gambar dari isi file. None bila bukan PNG/JPEG/WebP yang sah."""
    return _png_info(data) or _jpeg_info(data) or _webp_info(data)


def validate_photo(data: bytes, declared_mime: str) -> ImageInfo:
    declared = declared_mime.split(";")[0].strip().lower()
    if declared not in ALLOWED_MIME:
        raise PhotoError("Format foto harus PNG, JPG, atau WebP.")
    if not data:
        raise PhotoError("File foto kosong.")
    if len(data) > MAX_PHOTO_BYTES:
        raise PhotoError("Ukuran foto terlalu besar (maksimal 1 MB).")
    info = inspect_image(data)
    if info is None:
        raise PhotoError("File ini bukan gambar yang sah.")
    if info.mime != declared:
        raise PhotoError("Isi file tidak sesuai dengan jenis gambarnya.")
    if not (MIN_DIM <= info.width <= MAX_DIM and MIN_DIM <= info.height <= MAX_DIM):
        raise PhotoError(f"Ukuran gambar harus antara {MIN_DIM} dan {MAX_DIM} piksel.")
    return info


def normalize_preferences(current: dict[str, Any] | None, patch: dict[str, Any]) -> dict[str, Any]:
    """Gabungkan perubahan ke preferensi saat ini; kunci tak dikenal diabaikan, nilai dibatasi."""
    out = {**DEFAULT_PREFERENCES, **(current or {})}
    for key, default in DEFAULT_PREFERENCES.items():
        if key not in patch:
            continue
        v = patch[key]
        if isinstance(default, bool):
            if not isinstance(v, bool):
                raise ValueError(f"'{key}' harus benar/salah.")
            out[key] = v
        else:
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                raise ValueError(f"'{key}' harus berupa angka.")
            out[key] = round(min(1.0, max(0.0, float(v))), 2)
    return {k: out[k] for k in DEFAULT_PREFERENCES}
