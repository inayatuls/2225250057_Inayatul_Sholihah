from typing import Any

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.deps import DB, Student
from app.core.errors import AppError
from app.core.ratelimit import RateLimiter
from app.schemas import AssistantAsk
from app.services import assistant as svc
from app.services.progress import student_class

router = APIRouter(prefix="/assistant", tags=["assistant"])
assistant_limiter = RateLimiter()


async def _class_allows(db: DB, user_id: str) -> bool:
    cls = await student_class(db, user_id)
    return cls is None or cls.assistant_enabled


@router.get("/status")
async def status(user: Student, db: DB) -> dict[str, Any]:
    """Apakah asisten tersedia untuk siswa ini (kunci terpasang & tidak dimatikan guru)."""
    configured = svc.is_configured()
    allowed = await _class_allows(db, user.id)
    reason = None if configured and allowed else ("not_configured" if not configured else "disabled_by_teacher")
    return {"available": configured and allowed, "reason": reason}


@router.post("/ask")
async def ask(body: AssistantAsk, user: Student, db: DB) -> dict[str, str]:
    if not await _class_allows(db, user.id):
        raise AppError(403, "ASSISTANT_DISABLED", "Asisten dimatikan oleh gurumu untuk kelas ini.")
    question = " ".join(body.question.split())
    texts = [question] + [t.content for t in body.history]
    if any(svc.contains_personal_data(t) for t in texts):
        raise AppError(
            422,
            "PERSONAL_DATA",
            "Jangan menuliskan data pribadi seperti email atau nomor HP. Tanyakan materinya saja, ya.",
        )
    # Batas per siswa; kunci limiter memakai ID secara lokal saja, TIDAK dikirim ke Groq
    assistant_limiter.check(f"assistant:{user.id}", get_settings().assistant_rate_per_min)
    messages = svc.build_messages(question, [t.model_dump() for t in body.history])
    try:
        answer = await svc.ask_groq(messages)
    except svc.AssistantError as e:
        raise AppError(e.status, e.code, e.message) from e
    return {"answer": answer}
