"""Asisten tanya-jawab (Groq): ketersediaan, privasi data yang dikirim, pengaturan guru, galat."""

import json
from typing import Any

import httpx
import pytest
from httpx import AsyncClient

from app.api.v1.assistant import assistant_limiter
from app.core.config import get_settings
from app.services import assistant as svc
from tests.conftest import register_student, register_teacher

API = "/api/v1"


@pytest.fixture
def groq(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """Pasang kunci palsu & server Groq tiruan; kembalikan daftar permintaan yang 'terkirim'."""
    sent: list[dict[str, Any]] = []
    monkeypatch.setattr(get_settings(), "groq_api_key", "gsk_uji_palsu")
    assistant_limiter.reset()

    def handler(request: httpx.Request) -> httpx.Response:
        sent.append({"url": str(request.url), "headers": dict(request.headers), "body": json.loads(request.content)})
        return httpx.Response(200, json={"choices": [{"message": {"content": "Titik (−3, 2) ada di kuadran II."}}]})

    real = httpx.AsyncClient

    def fake_client(**kw: Any) -> httpx.AsyncClient:
        return real(transport=httpx.MockTransport(handler), **kw)

    monkeypatch.setattr(svc.httpx, "AsyncClient", fake_client)
    return sent


async def test_unavailable_without_key(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "groq_api_key", "")
    h = await register_student(client)
    st = (await client.get(f"{API}/assistant/status", headers=h)).json()
    assert st == {"available": False, "reason": "not_configured"}
    r = await client.post(f"{API}/assistant/ask", json={"question": "Apa itu kuadran?"}, headers=h)
    assert r.status_code == 503 and r.json()["detail"]["code"] == "ASSISTANT_UNAVAILABLE"


async def test_only_question_text_is_sent(client: AsyncClient, groq: list[dict[str, Any]]) -> None:
    h = await register_student(client, "aulia08")
    await client.patch(f"{API}/me", json={"full_name": "Aulia Rahma Putri"}, headers=h)
    r = await client.post(
        f"{API}/assistant/ask",
        json={
            "question": "Kenapa titik (−3, 2) ada di kuadran II?",
            "history": [
                {"role": "user", "content": "Apa itu kuadran?"},
                {"role": "assistant", "content": "Kuadran adalah..."},
            ],
        },
        headers=h,
    )
    assert r.status_code == 200 and "kuadran II" in r.json()["answer"]
    assert len(sent := groq) == 1
    req = sent[0]
    assert req["url"].endswith("/chat/completions")
    assert req["headers"]["authorization"] == "Bearer gsk_uji_palsu"
    body = req["body"]
    assert "user" not in body  # tidak ada ID pengguna
    raw = json.dumps(body, ensure_ascii=False)
    for secret in ("aulia08", "Aulia Rahma", "Raka", "research"):
        assert secret not in raw
    assert [m["role"] for m in body["messages"]] == ["system", "user", "assistant", "user"]
    assert body["messages"][-1]["content"] == "Kenapa titik (−3, 2) ada di kuadran II?"


async def test_personal_data_blocked_before_sending(client: AsyncClient, groq: list[dict[str, Any]]) -> None:
    h = await register_student(client)
    for q in ("Hubungi aku di aulia@mail.com ya", "nomorku 0812 3456 7890, jelaskan kuadran"):
        r = await client.post(f"{API}/assistant/ask", json={"question": q}, headers=h)
        assert r.status_code == 422 and r.json()["detail"]["code"] == "PERSONAL_DATA"
    assert groq == []  # tidak ada yang terkirim ke Groq


async def test_teacher_can_disable_per_class(client: AsyncClient, groq: list[dict[str, Any]]) -> None:
    t = await register_teacher(client)
    s = await register_student(client)
    cls = (await client.post(f"{API}/classes", json={"name": "VIII-A"}, headers=t)).json()
    assert cls["assistant_enabled"] is True
    await client.post(f"{API}/classes/join", json={"join_code": cls["join_code"]}, headers=s)
    await client.patch(f"{API}/classes/{cls['id']}", json={"assistant_enabled": False}, headers=t)
    assert (await client.get(f"{API}/assistant/status", headers=s)).json() == {
        "available": False,
        "reason": "disabled_by_teacher",
    }
    r = await client.post(f"{API}/assistant/ask", json={"question": "Apa itu sumbu X?"}, headers=s)
    assert r.status_code == 403 and groq == []
    assert (await client.get(f"{API}/assistant/status", headers=t)).status_code == 403  # khusus siswa


async def test_validation_and_rate_limit(
    client: AsyncClient, groq: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    h = await register_student(client)
    assert (await client.post(f"{API}/assistant/ask", json={"question": "x" * 501}, headers=h)).status_code == 422
    too_long_history = [{"role": "user", "content": "a"}] * 7
    assert (
        await client.post(f"{API}/assistant/ask", json={"question": "Halo?", "history": too_long_history}, headers=h)
    ).status_code == 422
    monkeypatch.setattr(get_settings(), "assistant_rate_per_min", 2)
    codes = [
        (await client.post(f"{API}/assistant/ask", json={"question": "Apa itu titik asal?"}, headers=h)).status_code
        for _ in range(3)
    ]
    assert codes == [200, 200, 429]


@pytest.mark.parametrize(
    ("status", "code"),
    [
        (401, "ASSISTANT_KEY_INVALID"),
        (404, "ASSISTANT_MODEL_UNAVAILABLE"),
        (429, "ASSISTANT_BUSY"),
        (500, "ASSISTANT_ERROR"),
    ],
)
async def test_groq_errors_are_friendly(monkeypatch: pytest.MonkeyPatch, status: int, code: str) -> None:
    monkeypatch.setattr(get_settings(), "groq_api_key", "gsk_uji_palsu")
    real = httpx.AsyncClient
    monkeypatch.setattr(
        svc.httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(lambda r: httpx.Response(status, json={})), **kw),
    )
    with pytest.raises(svc.AssistantError) as e:
        await svc.ask_groq(svc.build_messages("Apa itu kuadran?", []))
    assert e.value.code == code


async def test_empty_answer_is_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "groq_api_key", "gsk_uji_palsu")
    real = httpx.AsyncClient
    empty = {"choices": [{"message": {"content": "  "}}]}
    monkeypatch.setattr(
        svc.httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=empty)), **kw),
    )
    with pytest.raises(svc.AssistantError) as e:
        await svc.ask_groq(svc.build_messages("Apa itu kuadran?", []))
    assert e.value.code == "ASSISTANT_EMPTY"


async def test_reasoning_effort_only_for_gpt_oss(
    client: AsyncClient, groq: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    h = await register_student(client)
    monkeypatch.setattr(get_settings(), "groq_model", "openai/gpt-oss-120b")
    await client.post(f"{API}/assistant/ask", json={"question": "Apa itu kuadran?"}, headers=h)
    monkeypatch.setattr(get_settings(), "groq_model", "model-lain")
    await client.post(f"{API}/assistant/ask", json={"question": "Apa itu kuadran?"}, headers=h)
    assert groq[0]["body"]["reasoning_effort"] == "low"
    assert "reasoning_effort" not in groq[1]["body"]


def test_clean_answer_plain_text() -> None:
    raw = "## Kuadran\n**Kuadran II** berisi titik \((-3, 2)\).\n\n\n\nx‑nya negatif."
    assert svc.clean_answer(raw) == "Kuadran\nKuadran II berisi titik (-3, 2).\n\nx-nya negatif."


def test_clean_answer_removes_code_fences() -> None:
    assert svc.clean_answer("Titik asal itu (0, 0). 😊\n\n```") == "Titik asal itu (0, 0). 😊"
    assert svc.clean_answer("```text\n(3, -2)\n```") == "(3, -2)"


def test_system_prompt_has_no_personal_placeholders() -> None:
    # Syna tidak diberi nama siswa (privasi, CLAUDE.md §7); kepribadian tetap ada
    assert "Syna" in svc.SYSTEM_PROMPT and "KETEPATAN" in svc.SYSTEM_PROMPT
    assert "{" not in svc.SYSTEM_PROMPT
