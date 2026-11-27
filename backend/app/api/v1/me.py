from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from app.api.v1.auth import user_view
from app.core.deps import DB, CurrentUser, Student
from app.core.errors import AppError, forbidden, not_found
from app.core.security import hash_password, verify_password
from app.models import ClassMember, Classroom, User, UserPhoto
from app.schemas import ChangePassword, MePatch, PreferencesPatch
from app.services.literacy import student_profile
from app.services.profile import (
    AVATAR_CHARACTERS,
    MAX_PHOTO_BYTES,
    PhotoError,
    normalize_preferences,
    validate_photo,
)

router = APIRouter(prefix="/me", tags=["me"])
users_router = APIRouter(prefix="/users", tags=["me"])


@router.get("")
async def me(user: CurrentUser, db: DB) -> dict[str, Any]:
    return await user_view(db, user)


@router.patch("")
async def patch_me(body: MePatch, user: CurrentUser, db: DB) -> dict[str, Any]:
    if body.display_name is not None:
        if not body.display_name:
            raise AppError(422, "VALIDATION_ERROR", "Nama panggilan tidak boleh kosong.")
        user.display_name = body.display_name
    if body.onboarding_done is not None:
        user.onboarding_done = body.onboarding_done
    fields = body.model_fields_set
    if "full_name" in fields:
        user.full_name = body.full_name or None
    if "gender" in fields:
        user.gender = body.gender
    if body.avatar_character is not None:
        if body.avatar_character not in AVATAR_CHARACTERS:
            raise AppError(422, "VALIDATION_ERROR", "Avatar tidak dikenal.")
        user.avatar_character = body.avatar_character
    if body.avatar_kind is not None:
        if body.avatar_kind == "photo" and not user.photo_version:
            raise AppError(422, "VALIDATION_ERROR", "Unggah foto terlebih dahulu.")
        user.avatar_kind = body.avatar_kind
    await db.commit()
    return await user_view(db, user)


@router.post("/password", status_code=204)
async def change_password(body: ChangePassword, user: CurrentUser, db: DB) -> None:
    if user.role != "student" and len(body.new_password) < 8:
        raise AppError(422, "VALIDATION_ERROR", "Kata sandi guru minimal 8 karakter.")
    if not user.must_change_password and not verify_password(body.old_password or "", user.password_hash):
        raise AppError(401, "INVALID_CREDENTIALS", "Kata sandi lama salah.")
    user.password_hash = hash_password(body.new_password)
    user.must_change_password = False
    await db.commit()


@router.get("/literacy-profile")
async def literacy_profile(user: Student, db: DB) -> dict[str, Any]:
    return await student_profile(db, user.id)


# ------------------------------------------------------------ pengaturan audio & sapaan


@router.put("/preferences")
async def put_preferences(body: PreferencesPatch, user: CurrentUser, db: DB) -> dict[str, Any]:
    try:
        user.preferences = normalize_preferences(user.preferences, body.model_dump(exclude_none=True))
    except ValueError as e:
        raise AppError(422, "VALIDATION_ERROR", str(e)) from e
    await db.commit()
    return user.preferences


# ------------------------------------------------------------ foto profil


@router.put("/photo")
async def upload_photo(request: Request, user: CurrentUser, db: DB) -> dict[str, Any]:
    """Body = isi gambar mentah (Content-Type: image/webp | image/jpeg | image/png)."""
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_PHOTO_BYTES:
        raise AppError(413, "PHOTO_TOO_LARGE", "Ukuran foto terlalu besar (maksimal 1 MB).")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_PHOTO_BYTES:
            raise AppError(413, "PHOTO_TOO_LARGE", "Ukuran foto terlalu besar (maksimal 1 MB).")
    try:
        info = validate_photo(bytes(data), request.headers.get("content-type", ""))
    except PhotoError as e:
        raise AppError(422, "INVALID_PHOTO", str(e)) from e
    photo = await db.get(UserPhoto, user.id)
    if photo is None:
        photo = UserPhoto(user_id=user.id, mime=info.mime, data=bytes(data), width=info.width, height=info.height)
        db.add(photo)
    else:
        photo.mime, photo.data, photo.width, photo.height = info.mime, bytes(data), info.width, info.height
        photo.updated_at = datetime.now(UTC)
    user.photo_version = (user.photo_version or 0) + 1
    user.avatar_kind = "photo"
    await db.commit()
    return await user_view(db, user)


@router.delete("/photo")
async def delete_photo(user: CurrentUser, db: DB) -> dict[str, Any]:
    photo = await db.get(UserPhoto, user.id)
    if photo is not None:
        await db.delete(photo)
    user.photo_version = 0
    user.avatar_kind = "character"
    await db.commit()
    return await user_view(db, user)


async def _can_view_photo(db: DB, viewer: User, owner_id: str) -> bool:
    """Foto hanya untuk pemiliknya dan guru di kelas siswa itu (serta admin)."""
    if viewer.id == owner_id or viewer.role == "admin":
        return True
    if viewer.role != "teacher":
        return False
    q = (
        select(ClassMember.id)
        .join(Classroom, Classroom.id == ClassMember.class_id)
        .where(ClassMember.student_id == owner_id, Classroom.teacher_id == viewer.id)
    )
    return (await db.execute(q)).first() is not None


@users_router.get("/{user_id}/photo")
async def get_photo(user_id: str, viewer: CurrentUser, db: DB) -> Response:
    if not await _can_view_photo(db, viewer, user_id):
        raise forbidden("FORBIDDEN_PHOTO", "Kamu tidak punya akses ke foto ini.")
    photo = await db.get(UserPhoto, user_id)
    if photo is None:
        raise not_found("Foto tidak ditemukan.")
    return Response(
        content=photo.data,
        media_type=photo.mime,
        headers={
            "Cache-Control": "private, max-age=86400",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Content-Disposition": "inline",
        },
    )
