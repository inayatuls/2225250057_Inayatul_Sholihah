"""Soal grafik interaktif (G1–G4): pemeriksaan otomatis, kebenaran matematis kunci, dan alur API."""

from typing import Any

from httpx import AsyncClient

from app.seed import load_questions
from app.services.grading import grade, quadrant_of
from app.services.modeling import pt
from tests.conftest import register_student

API = "/api/v1"
QS = {q["slug"]: q for q in load_questions() if q["module"].startswith("G")}


def g(slug: str, answer: dict[str, Any]) -> Any:
    q = QS[slug]
    return grade(q["type"], answer, q, 0)


# ------------------------------------------------------------ place_points


def test_place_points_correct_regardless_of_order_sent() -> None:
    pts = [{"label": "C", "x": 5, "y": -2}, {"label": "A", "x": -4, "y": 3}, {"label": "B", "x": 2, "y": 5}]
    assert g("g3-01", {"points": pts}).is_correct


def test_place_points_specific_feedback() -> None:
    r = g("g3-01", {"points": [{"label": "A", "x": -4, "y": 3}, {"label": "B", "x": 2, "y": 5}]})
    assert not r.is_correct and r.feedback == "Titik C belum ditaruh."
    r = g(
        "g3-01",
        {"points": [{"label": "A", "x": 3, "y": -4}, {"label": "B", "x": 2, "y": 5}, {"label": "C", "x": 5, "y": -2}]},
    )
    assert r.misconception_code == "MK-1" and r.feedback.startswith("Titik A belum tepat.")
    r = g(
        "g3-01",
        {"points": [{"label": "A", "x": -4, "y": 3}, {"label": "B", "x": 2, "y": 4}, {"label": "C", "x": 5, "y": -2}]},
    )
    assert r.feedback == "Titik B belum tepat. Titik B di (2, 4). Coba geser 1 kotak ke atas."


# ------------------------------------------------------------ point_in_region


def test_point_in_region_accepts_any_valid_point() -> None:
    # x = −3 wajib; y boleh positif berapa saja (banyak jawaban benar)
    for y in (1, 5, 8):
        assert g("g2-03", {"points": [{"x": -3, "y": y}]}).is_correct
    for x in (-1, -7):
        assert not g("g2-03", {"points": [{"x": x, "y": 2}]}).is_correct
    r = g("g2-03", {"points": [{"x": 3, "y": 2}]})
    assert not r.is_correct and "kuadran I" in r.feedback
    r = g("g2-03", {"points": [{"x": -2, "y": 3}]})
    assert r.misconception_code == "MK-5" and "seharusnya 3 satuan" in r.feedback


def test_point_in_region_distinct_quadrants() -> None:
    assert g("g1-01", {"points": [{"x": 1, "y": 3}, {"x": 5, "y": -3}]}).is_correct
    r = g("g1-01", {"points": [{"x": 1, "y": 3}, {"x": 5, "y": 3}]})
    assert not r.is_correct and "kuadran yang sama" in r.feedback
    r = g("g1-01", {"points": [{"x": 0, "y": 3}, {"x": 5, "y": -3}]})
    assert not r.is_correct and "sumbu Y" in r.feedback
    assert not g("g1-01", {"points": [{"x": 1, "y": 3}]}).is_correct


def test_point_in_region_unique_answer() -> None:
    assert g("g1-06", {"points": [{"x": -4, "y": -4}]}).is_correct
    assert not g("g1-06", {"points": [{"x": 4, "y": -4}]}).is_correct


# ------------------------------------------------------------ identify_point & numeric_multi


def test_identify_point() -> None:
    assert g("g4-03", {"label": "C"}).is_correct
    r = g("g4-03", {"label": "A"})
    assert not r.is_correct and "sudah berada di posisi yang benar" in r.feedback
    assert g("g1-03", {"label": "R"}).misconception_code == "MK-5"


def test_numeric_multi_and_swap() -> None:
    assert g("g3-03", {"values": {"x_axis": 3, "y_axis": 5}}).is_correct
    r = g("g3-03", {"values": {"x_axis": 5, "y_axis": 3}})
    assert not r.is_correct and r.misconception_code == "MK-5" and "tertukar" in r.feedback
    r = g("g3-03", {"values": {"x_axis": 3, "y_axis": 4}})
    assert r.feedback == "Periksa lagi: Jarak P ke sumbu Y."


# ------------------------------------------------------------ kebenaran matematis (dihitung ulang)


def _given(slug: str) -> dict[str, tuple[int, int]]:
    return {p["label"]: (p["x"], p["y"]) for p in QS[slug]["canvas"]["given_points"]}


def test_keys_are_mathematically_correct() -> None:
    # g1-03: |x| terbesar
    gp = _given("g1-03")
    assert QS["g1-03"]["answer"]["label"] == max(gp, key=lambda k: abs(gp[k][0]))
    # g1-04: jajargenjang D = A + C − B
    a, b, c = _given("g1-04")["A"], _given("g1-04")["B"], _given("g1-04")["C"]
    assert QS["g1-04"]["answer"]["points"] == [{"x": a[0] + c[0] - b[0], "y": a[1] + c[1] - b[1]}]
    # g2-02: persegi panjang D = (x_A, y_C)
    a, c = _given("g2-02")["A"], _given("g2-02")["C"]
    assert QS["g2-02"]["answer"]["points"] == [{"x": a[0], "y": c[1]}]
    # g2-04: (−2 + 7, −3 + 5)
    assert QS["g2-04"]["answer"]["points"] == [{"x": -2 + 7, "y": -3 + 5}]
    # g3-03 / g4-04: jarak ke sumbu
    p = _given("g3-03")["P"]
    assert QS["g3-03"]["answer"]["values"] == {"x_axis": abs(p[1]), "y_axis": abs(p[0])}
    r = _given("g4-04")["R"]
    assert QS["g4-04"]["answer"]["values"] == {"x_axis": abs(r[1]), "y_axis": abs(r[0])}
    # g3-05: luas
    e, f, gg = _given("g3-05")["E"], _given("g3-05")["F"], _given("g3-05")["G"]
    assert QS["g3-05"]["answer"]["value"] == abs(f[0] - e[0]) * abs(gg[1] - f[1])
    # g4-03: C ditaruh tertukar, A & B benar
    asked = {"A": (2, -3), "B": (-3, 2), "C": (-2, -3)}
    placed = _given("g4-03")
    wrong = [k for k in asked if asked[k] != placed[k]]
    assert wrong == [QS["g4-03"]["answer"]["label"]]
    # g4-02: 7 satuan × 100 m
    a2, b2 = _given("g4-02")["A"], _given("g4-02")["B"]
    keyed = next(o["text"] for o in QS["g4-02"]["options"] if o["id"] == QS["g4-02"]["answer"]["option"])
    assert keyed == f"{abs(b2[0] - a2[0]) * 100} m"
    # g2-05: model (2 − 4, −3 + 6)
    keyed = next(o["text"] for o in QS["g2-05"]["options"] if o["id"] == QS["g2-05"]["answer"]["option"])
    assert keyed == "(2 − 4, −3 + 6)" and pt(2 - 4, -3 + 6) == "(−2, 3)"
    # g1-02: (a, −a), a > 0 → kuadran IV
    assert all(quadrant_of(av, -av) == "IV" for av in (0.5, 1, 7)) and QS["g1-02"]["answer"]["option"] == "a"


def test_each_indicator_has_varied_types() -> None:
    for code, process in (("G1", "reasoning"), ("G2", "formulate"), ("G3", "employ"), ("G4", "interpret")):
        qs = [q for q in QS.values() if q["module"] == code]
        assert len(qs) >= 6
        assert all(q["literacy"]["process"] == process for q in qs)
        types = {q["type"] for q in qs}
        assert len(types) >= 3, code
        assert sum(1 for q in qs if q["type"] == "multiple_choice") <= 2, "tidak semua soal pilihan ganda"
    all_types = {q["type"] for q in QS.values()}
    for t in ("place_points", "point_in_region", "identify_point", "numeric_multi", "read_point", "plot_point"):
        assert t in all_types


# ------------------------------------------------------------ API


async def test_graph_sets_api_and_reasoning_profile(client: AsyncClient) -> None:
    h = await register_student(client)
    sets = (await client.get(f"{API}/graph-sets", headers=h)).json()
    assert [(s["code"], s["progress"]["status"]) for s in sets] == [
        ("G1", "not_started"),
        ("G2", "not_started"),
        ("G3", "not_started"),
        ("G4", "not_started"),
    ]
    assert [m["code"] for m in (await client.get(f"{API}/modules", headers=h)).json()] == [f"M{i}" for i in range(1, 7)]
    assert (await client.post(f"{API}/practice-levels/G4/start", headers=h)).status_code == 204

    qs = (await client.get(f"{API}/modules/G1/questions", headers=h)).json()["questions"]
    body = str(qs)
    assert "constraints" not in body and "solution_steps" not in body
    q1 = next(q for q in qs if q["slug"] == "g1-01")
    assert q1["canvas"]["max_points"] == 2 and q1["canvas"]["labels"] == ["A", "B"]

    # Jawaban salah → langsung ada pembahasan & contoh jawaban benar untuk ditampilkan di grafik
    r = (
        await client.post(
            f"{API}/attempts",
            json={"question_id": q1["id"], "answer": {"points": [{"x": 1, "y": 3}, {"x": 2, "y": 3}]}},
            headers=h,
        )
    ).json()
    assert not r["is_correct"] and r["solution_steps"] and r["correct_answer"]["points"]

    q6 = next(q for q in qs if q["slug"] == "g1-06")
    r = (
        await client.post(
            f"{API}/attempts", json={"question_id": q6["id"], "answer": {"points": [{"x": -4, "y": -4}]}}, headers=h
        )
    ).json()
    assert r["is_correct"] and r["score"] == 100

    prof = (await client.get(f"{API}/me/literacy-profile", headers=h)).json()
    by = {p["process"]: p for p in prof["processes"]}
    assert list(by) == ["reasoning", "formulate", "employ", "interpret"]
    assert by["reasoning"]["score"] == 50  # 1 dari 2 soal benar
    assert by["reasoning"]["label"] == "Penalaran Matematis"
