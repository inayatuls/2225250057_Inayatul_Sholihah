# Kartesia — image produksi (Render Web Service, Docker).
# Satu layanan: FastAPI menyajikan API (/api/v1) dan PWA hasil build React dari domain yang sama.
# Rahasia (DATABASE_URL, JWT_SECRET, GROQ_API_KEY) TIDAK ada di image; diisi lewat Environment di Render.

# ---------- Tahap 1: build frontend (PWA) ----------
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# VITE_API_URL sengaja kosong: frontend memanggil /api/v1 di domain yang sama
RUN npm run build

# ---------- Tahap 2: runtime backend ----------
FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    APP_ENV=production \
    PORT=8000
WORKDIR /app/backend

# Dependensi dulu (lapisan cache), dibaca langsung dari pyproject.toml
COPY backend/pyproject.toml ./
RUN python -c "import tomllib; d = tomllib.load(open('pyproject.toml', 'rb')); print('\n'.join(d['project']['dependencies']))" > /tmp/requirements.txt \
    && pip install -r /tmp/requirements.txt \
    && rm /tmp/requirements.txt

# Kode backend (termasuk data materi app/seed/*.json) dan migrasi
COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./
COPY backend/scripts/start.sh ./scripts/start.sh
# Hasil build frontend → /app/frontend/dist (lokasi bawaan settings.frontend_dist)
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Jalan sebagai pengguna biasa, bukan root
RUN useradd --create-home --uid 10001 kartesia && chmod +x ./scripts/start.sh
USER kartesia

EXPOSE 8000
CMD ["./scripts/start.sh"]
