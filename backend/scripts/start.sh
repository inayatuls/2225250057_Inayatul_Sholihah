#!/bin/sh
# Perintah start container produksi (dipanggil oleh Dockerfile).
# 1) migrasi skema  2) isi/perbarui materi & soal (idempoten, TANPA akun demo)  3) jalankan server
set -e

python -m alembic upgrade head
python -m app.seed

# --proxy-headers: Render meneruskan HTTPS & IP asli lewat header X-Forwarded-*
exec python -m uvicorn app.main:app \
  --host 0.0.0.0 \
  --port "${PORT:-8000}" \
  --proxy-headers \
  --forwarded-allow-ips "*" \
  --no-server-header
