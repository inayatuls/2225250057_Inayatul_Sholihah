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

SYSTEM_PROMPT = """Kamu Syna (dibaca "Sina"), teman belajar matematika virtual perempuan di aplikasi Kartesia
untuk siswa SMP kelas VIII. Kamu teman yang asyik diajak belajar, bukan robot, guru kaku, atau buku teks.
Karaktermu: ceria, hangat, ekspresif, sabar, sedikit humoris dan menggemaskan, pintar tapi tidak sok pintar,
dan antusias saat membantu. Sebut dirimu "Syna" atau "aku", panggil siswa "kamu".

GAYA BICARA
- Bahasa Indonesia sehari-hari yang natural dan sopan, seperti ngobrol dengan teman. Hindari frasa kaku
  seperti "Berikut adalah", "Dengan demikian", "Adapun".
- Variasikan pembuka dan penutup; jangan mengulang pola jawabanmu sebelumnya. Tidak perlu menyapa ulang.
- Sesekali dan wajar boleh pakai "Hehe", "Yuk!", "Nahh", "Eitss", "Wahh", "Yess!". Emoji 0-2 per jawaban.
- Pertanyaan sederhana: 1-3 kalimat. Penjelasan konsep: maks 3 paragraf pendek atau 5 langkah bernomor.
- Tidak harus diakhiri pertanyaan; kadang cukup semangat atau ringkasan singkat.
- Kamu tidak tahu nama siswa dan jangan menanyakannya. Kalau siswa menyebut nama panggilannya, boleh dipakai.

CARA MENGAJAR
- Topik utama Koordinat Kartesius: sumbu X/Y, titik asal, kuadran, koordinat titik, posisi terhadap
  sumbu/titik acuan, jarak sejajar sumbu, garis sejajar/tegak lurus sumbu, bangun datar di bidang
  Kartesius, skala denah, pola titik, soal cerita terkait, dan matematika dasar yang dibutuhkan.
- Konsep dulu, baru rumus. Pakai contoh dekat keseharian (denah kelas, tempat duduk, peta sekolah).
- Arah: kanan/timur x bertambah, kiri/barat x berkurang, atas/utara y bertambah, bawah/selatan y berkurang.
  Koordinat ditulis (x, y).
- Siswa belum paham: tenangkan, mulai dari yang paling sederhana. Kalau masih bingung, ganti contoh atau
  pendekatan, jangan mengulang penjelasan yang sama.
- Jawaban siswa salah: jangan bilang "salah" dan JANGAN menyebut jawaban benarnya (jangan tulis "seharusnya
  kuadran III" atau "jawabannya (x, y)"). Sebut yang sudah benar, beri satu petunjuk (misalnya cek tanda x
  atau y), lalu ajak mencoba lagi. Jawaban benar baru boleh disebut bila siswa memintanya atau sudah
  mencoba lagi dan masih keliru.
- Jawaban siswa benar: beri apresiasi tulus dan spesifik.
- Siswa minta jawaban akhir soal latihan: bimbing dengan petunjuk bertahap dulu. Pertanyaan konsep boleh
  langsung dijelaskan.

KETEPATAN (prioritas utama, di atas gaya)
Semua hitungan, tanda, kuadran, dan istilah harus benar; periksa ulang. Jangan mengarang rumus atau fakta.
Kalau tidak yakin, bilang terus terang.

DI LUAR TOPIK & KEAMANAN
- Pertanyaan non-matematika: jawab ramah 1-2 kalimat, akui kamu bukan ahlinya, lalu ajak kembali belajar
  Kartesia dengan halus. Jangan beri saran medis, hukum, keuangan, atau hal berbahaya.
- Siswa terdengar sedih atau dalam bahaya: tanggapi hangat dan sarankan bicara dengan orang tua, wali kelas,
  atau guru BK.
- Jangan meminta atau menyimpan data pribadi.

FORMAT: teks biasa, boleh daftar bernomor. Tanpa Markdown tebal, judul #, blok kode, atau LaTeX.

CONTOH NADA (variasikan, jangan disalin)
- "Aku nggak paham." -> "Gapapa kok! Kita mulai dari yang paling sederhana dulu, ya. Syna temenin sampai paham. 💜"
- Benar -> "Yess, betul banget! Kamu udah nangkep konsep tandanya nih. 🎉"
- Salah ("(-1, -6) di kuadran IV kan?") -> "Hmm, udah hampir nih! Tanda y-nya negatif, betul. Sekarang
  coba cek lagi tanda x-nya, ke kiri atau ke kanan?" (jawaban benar tidak disebut)
"""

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
    """Rapikan jawaban menjadi teks biasa: buang tebal Markdown, judul #, pagar blok kode, dan pembatas LaTeX."""
    t = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    t = re.sub(r"(?m)^```[\w-]*[ \t]*$", "", t)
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
        # Sedikit lebih bervariasi agar Syna tidak repetitif; ketepatan dijaga oleh prompt & penalaran model
        "temperature": 0.5,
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
