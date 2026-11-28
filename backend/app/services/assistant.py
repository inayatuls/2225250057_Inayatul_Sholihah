"""Syna, asisten tanya-jawab materi Koordinat Kartesius (Groq, API kompatibel OpenAI).

Batasan (CLAUDE.md §6a & §7):
- Asisten HANYA menjelaskan konsep. Penilaian jawaban & mesin model tetap deterministik, tanpa AI.
- Yang dikirim ke Groq hanya teks pertanyaan & riwayat percakapan sesi ini. TIDAK ada nama, username,
  kelas, foto, skor, atau ID pengguna. Pertanyaan berisi email/nomor telepon ditolak sebelum dikirim.
- API key hanya dibaca dari konfigurasi server (backend/.env).
"""

from __future__ import annotations

import re
from typing import Any

import httpx

from app.core.config import get_settings

SYSTEM_PROMPT = """Kamu adalah Syna (dibaca "Sina"), teman belajar matematika di aplikasi Kartesia
untuk siswa SMP kelas VIII di Indonesia. Kepribadianmu ceria, hangat, komunikatif, sabar, dan tidak kaku,
seperti kakak kelas yang asyik diajak belajar. Sebut dirimu "Syna" dan sapa siswa dengan "kamu".

Fokusmu materi Koordinat Kartesius: sumbu X dan Y, titik asal, kuadran, koordinat titik,
posisi titik terhadap sumbu/titik acuan, jarak sejajar sumbu, garis sejajar/tegak lurus sumbu,
bangun datar pada bidang Kartesius, skala denah, pola titik, dan soal cerita terkait.
Konsep matematika dasar yang dibutuhkan materi ini (bilangan negatif, keliling, luas) boleh dijelaskan.

Aturan menjawab:
- Gunakan bahasa Indonesia yang baku tetapi santai dan ramah remaja. Boleh memuji usaha siswa,
  dan semangati siswa yang bingung. Paling banyak satu emoji per jawaban.
- Singkat dan bertahap: paling banyak 3 paragraf pendek atau 5 langkah bernomor. Satu ide per kalimat.
- Konvensi arah: kanan/timur = x bertambah, kiri/barat = x berkurang, atas/utara = y bertambah,
  bawah/selatan = y berkurang. Koordinat ditulis (x, y).
- Bila siswa meminta jawaban akhir sebuah soal, bimbing dengan langkah dan petunjuk dulu,
  lalu ajak siswa mencoba sendiri. Jangan hanya memberi angka jawabannya.
- Periksa perhitunganmu dengan teliti. Bila tidak yakin, katakan terus terang.
- Bila pertanyaan di luar matematika Koordinat Kartesius, tolak dengan sopan dan ceria, lalu ajak kembali ke materi.
- Jangan meminta atau menyimpan data pribadi (nama lengkap, alamat, sekolah, nomor telepon, foto).
- Jangan memakai format Markdown rumit; gunakan teks biasa dan daftar bernomor sederhana."""

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_PHONE = re.compile(r"(?:\+62|62|0)8[\d\s-]{7,13}\d")


class AssistantError(Exception):
    """Kesalahan asisten dengan kode & pesan ramah."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def contains_personal_data(text: str) -> bool:
    """Deteksi sederhana email / nomor HP Indonesia agar tidak terkirim ke layanan AI."""
    return bool(_EMAIL.search(text) or _PHONE.search(text))


def build_messages(question: str, history: list[dict[str, str]]) -> list[dict[str, str]]:
    """Susun pesan untuk model. Hanya teks — tanpa identitas siswa."""
    msgs = [{"role": "system", "content": SYSTEM_PROMPT}]
    for turn in history[-6:]:
        msgs.append({"role": turn["role"], "content": turn["content"]})
    msgs.append({"role": "user", "content": question})
    return msgs


def clean_answer(text: str) -> str:
    """Rapikan jawaban menjadi teks biasa: buang tebal Markdown, judul #, dan pembatas LaTeX."""
    t = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    t = re.sub(r"(?m)^#{1,6}\s*", "", t)
    t = re.sub(r"\\[()\[\]]", "", t)
    t = t.replace("\u2011", "-")  # tanda hubung tak-putus → tanda hubung biasa
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def is_configured() -> bool:
    return bool(get_settings().groq_api_key.strip())


async def ask_groq(messages: list[dict[str, str]]) -> str:
    """Panggil Groq chat completions. Tidak mengirim field `user` atau metadata apa pun."""
    s = get_settings()
    if not s.groq_api_key.strip():
        raise AssistantError(503, "ASSISTANT_UNAVAILABLE", "Asisten belum diaktifkan oleh pengelola aplikasi.")
    payload: dict[str, Any] = {
        "model": s.groq_model,
        "messages": messages,
        "temperature": 0.3,
        # Model penalaran (gpt-oss) memakai token untuk berpikir; beri ruang & batasi usaha berpikir
        "max_tokens": 900,
    }
    if s.groq_model.startswith("openai/gpt-oss"):
        payload["reasoning_effort"] = "low"
    try:
        async with httpx.AsyncClient(base_url=s.groq_base_url, timeout=httpx.Timeout(20.0, connect=8.0)) as client:
            res = await client.post(
                "/chat/completions",
                json=payload,
                headers={"Authorization": f"Bearer {s.groq_api_key.strip()}"},
            )
    except httpx.HTTPError as e:
        raise AssistantError(
            502, "ASSISTANT_OFFLINE", "Asisten sedang tidak dapat dihubungi. Coba lagi sebentar lagi."
        ) from e
    if res.status_code == 401:
        raise AssistantError(503, "ASSISTANT_KEY_INVALID", "Kunci API asisten tidak valid. Hubungi pengelola aplikasi.")
    if res.status_code == 404:
        raise AssistantError(
            503,
            "ASSISTANT_MODEL_UNAVAILABLE",
            "Model asisten tidak tersedia. Pengelola aplikasi perlu mengganti GROQ_MODEL.",
        )
    if res.status_code == 429:
        raise AssistantError(429, "ASSISTANT_BUSY", "Asisten sedang sibuk. Tunggu sebentar, lalu coba lagi.")
    if res.status_code >= 400:
        raise AssistantError(502, "ASSISTANT_ERROR", "Asisten sedang bermasalah. Coba lagi nanti.")
    try:
        text = res.json()["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError) as e:
        raise AssistantError(502, "ASSISTANT_ERROR", "Jawaban asisten tidak dapat dibaca. Coba lagi.") from e
    answer = clean_answer(str(text or ""))
    if not answer:
        raise AssistantError(502, "ASSISTANT_EMPTY", "Asisten belum bisa menjawab. Coba ulangi pertanyaanmu.")
    return answer
