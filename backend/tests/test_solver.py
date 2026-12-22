# Unit tests for the solver and the backend business logic (owner: almog).
# HTTP/API and full brute-force tests live in ella's files in this folder.

import json
import random
import time
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

import pulp
import pytest

from app import ValidationError, create_app, load_brands, optimize, parse_origins, validate_amount
from solver import CardSolver, dominance_bounds, solve_dp

BRANDS = {b["id"]: b for b in load_brands()}
SOLVER = CardSolver()


def reference(cards: list[int], amount: int) -> tuple[int, int]:
    """Independent DP: (largest reachable sum <= amount, fewest cards for it)."""
    inf = 10**9
    best = [inf] * (amount + 1)
    best[0] = 0
    for s in range(1, amount + 1):
        for c in cards:
            if c <= s and best[s - c] + 1 < best[s]:
                best[s] = best[s - c] + 1
    used = max(s for s in range(amount + 1) if best[s] < inf)
    return used, best[used]


def check_invariants(cards: list[int], amount: int, result: dict) -> None:
    assert result["status"] == "ok"
    assert all(v in cards for v in result["cards"])
    assert all(isinstance(k, int) and k >= 1 for k in result["cards"].values())
    assert result["used"] == sum(v * k for v, k in result["cards"].items())
    assert result["used"] <= amount
    assert result["numCards"] == sum(result["cards"].values())


# ---- PRODUCT.md M2 example rows 9-39 (through optimize(), so rounding is covered too) ----
OK_ROWS = [
    # row, brand, amount, accepted card mixes, used, wasted, numCards
    (9, "shufersal", 53, [{50: 1}], 50, 3, 1),
    (10, "shufersal", 53.5, [{50: 1}], 50, 3.5, 1),
    (11, "shufersal", 53.3, [{50: 1}], 50, 3.3, 1),
    (12, "shufersal", 60, [{40: 1, 20: 1}, {30: 2}], 60, 0, 2),
    (13, "shufersal", 35, [{20: 1, 15: 1}], 35, 0, 2),
    (14, "shufersal", 15, [{15: 1}], 15, 0, 1),
    (17, "shufersal", 250, [{200: 1, 50: 1}], 250, 0, 2),
    (18, "shufersal", 1000, [{200: 5}], 1000, 0, 5),
    (19, "be", 149, [{100: 1}], 100, 49, 1),
    (20, "be", 150, [{100: 1, 50: 1}], 150, 0, 2),
    (22, "victory", 45, [{30: 1, 15: 1}], 45, 0, 2),
    (23, "victory", 25, [{15: 1}], 15, 10, 1),
    (24, "victory", 95, [{50: 1, 30: 1, 15: 1}, {40: 2, 15: 1}], 95, 0, 3),
    (25, "victory", 290, [{200: 1, 90: 1}], 290, 0, 2),
    (27, "nitzat", 170, [{150: 1, 20: 1}], 170, 0, 2),
    (28, "nitzat", 25, [{20: 1}], 20, 5, 1),
    (31, "yummy", 90, [{40: 2}], 80, 10, 2),
    (32, "yummy", 130, [{40: 3}], 120, 10, 3),
    (33, "yummy", 250, [{150: 1, 100: 1}], 250, 0, 2),
    (34, "yummy", 450, [{300: 1, 150: 1}], 450, 0, 2),
    (35, "shefa", 130, [{100: 1, 30: 1}, {90: 1, 40: 1}], 130, 0, 2),
    (36, "shefa", 210, [{100: 1, 90: 1, 20: 1}, {90: 2, 30: 1}], 210, 0, 3),
    (37, "king", 70, [{50: 1, 20: 1}, {40: 1, 30: 1}], 70, 0, 2),
    (39, "king", 10000, [{200: 50}], 10000, 0, 50),
]

BELOW_ROWS = [
    # row, brand, amount, minCard
    (15, "shufersal", 14, 15),
    (16, "shufersal", 0.5, 15),
    (21, "be", 49, 50),
    (26, "victory", 14.99, 15),
    (29, "nitzat", 19, 20),
    (30, "yummy", 35, 40),
    (38, "king", 15, 20),
]


def run(brand_id: str, amount) -> dict:
    return optimize(BRANDS[brand_id], validate_amount({"amount": amount}), SOLVER)


@pytest.mark.parametrize("row,brand,amount,mixes,used,wasted,num", OK_ROWS, ids=[f"row{r[0]}" for r in OK_ROWS])
def test_example_ok_rows(row, brand, amount, mixes, used, wasted, num):
    d = run(brand, amount)
    assert d["status"] == "ok"
    assert d["cards"] in [[{"value": v, "count": k} for v, k in sorted(m.items(), reverse=True)] for m in mixes]
    assert d["used"] == used
    assert d["wasted"] == wasted
    assert json.dumps(d["wasted"]) == json.dumps(wasted)  # 3 not 3.0, 3.3 not 3.2999...
    assert d["numCards"] == num


@pytest.mark.parametrize("row,brand,amount,min_card", BELOW_ROWS, ids=[f"row{r[0]}" for r in BELOW_ROWS])
def test_example_below_minimum_rows(row, brand, amount, min_card):
    d = run(brand, amount)
    assert d["status"] == "below_minimum"
    assert d["cards"] == []
    assert d["used"] == 0 and d["numCards"] == 0
    assert d["wasted"] == amount
    assert d["minCard"] == min_card


@pytest.mark.parametrize("brand,amount", [("victory", 345), ("shufersal", 285), ("shufersal", 5425), ("yummy", 9999)])
def test_cards_array_is_largest_first(brand, amount):
    d = run(brand, amount)
    values = [item["value"] for item in d["cards"]]
    assert values == sorted(values, reverse=True) and len(set(values)) == len(values)
    assert all(list(item) == ["value", "count"] and item["count"] >= 1 for item in d["cards"])
    assert d["used"] == sum(i["value"] * i["count"] for i in d["cards"])
    assert d["numCards"] == sum(i["count"] for i in d["cards"])


def test_ok_result_shape():
    d = run("shufersal", 53.5)
    assert list(d) == ["status", "brand", "amount", "cards", "used", "wasted", "numCards", "minCard"]
    assert d["brand"] == "shufersal" and d["amount"] == 53.5 and d["minCard"] == 15


# ---- optimality against an independent DP (ella's brute-force covers 1..1000 for every store) ----
@pytest.mark.parametrize("brand_id", list(BRANDS))
def test_matches_reference_small_amounts(brand_id):
    cards = BRANDS[brand_id]["cards"]
    for amount in range(cards[0], 151):
        r = SOLVER.solve(cards, amount)
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == reference(cards, amount), amount


@pytest.mark.parametrize("brand_id", list(BRANDS))
def test_matches_reference_random_large_amounts(brand_id):
    cards = BRANDS[brand_id]["cards"]
    rng = random.Random(f"seed-{brand_id}")
    for amount in [9999, 10000] + rng.sample(range(151, 10000), 8):
        r = SOLVER.solve(cards, amount)
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == reference(cards, amount), amount


def test_less_waste_beats_fewer_cards():
    # 35 with {15,20,30}: {20,15} wastes 0 with 2 cards; {30} wastes 5 with 1 card
    r = SOLVER.solve([15, 20, 30], 35)
    assert r["cards"] == {20: 1, 15: 1}


def test_no_upper_limit_per_card():
    assert SOLVER.solve([50, 100], 1000)["cards"] == {100: 10}
    assert SOLVER.solve([7], 70)["cards"] == {7: 10}


def test_amount_equal_to_min_and_just_below():
    assert SOLVER.solve([20, 30], 20)["cards"] == {20: 1}
    assert SOLVER.solve([20, 30], 19)["status"] == "below_minimum"
    assert SOLVER.solve([20, 30], 0)["status"] == "below_minimum"


def test_unreachable_gap_inside_range():
    # shufersal cannot make 25 (no 5 or 10 card): best is 20
    r = SOLVER.solve(BRANDS["shufersal"]["cards"], 25)
    assert r["used"] == 20 and r["numCards"] == 1


def test_card_order_and_duplicates_in_input_do_not_matter():
    assert SOLVER.solve([200, 15, 50, 15, 20], 235) == SOLVER.solve([15, 20, 50, 200], 235)


def test_non_gcd_one_card_set():
    # gcd 1, so the presolve is a no-op and many amounts are unreachable
    cards = [7, 11]
    for amount in range(7, 120):
        r = SOLVER.solve(cards, amount)
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == reference(cards, amount)


@pytest.mark.parametrize("cards,amount", [([], 10), ([0, 5], 10), ([-5], 10), ([5.5], 10), ([True], 10),
                                           ([5], -1), ([5], 5.5), ([5], True)])
def test_solver_rejects_bad_input(cards, amount):
    with pytest.raises(ValueError):
        SOLVER.solve(cards, amount)


def test_dominance_bounds():
    # shufersal in units of 5: 15,20,30,40,50,100,200 -> 3,4,6,8,10,20,40
    # 2×15=30 (1 card), 2×20=40, 3×30=90+... (3×6=18=10+8), 3×40=120=100+20, 2×50=100, 2×100=200
    assert dominance_bounds((3, 4, 6, 8, 10, 20, 40)) == {3: 1, 4: 1, 6: 2, 8: 2, 10: 1, 20: 1}
    assert dominance_bounds((7,)) == {}
    assert dominance_bounds((1, 2)) == {1: 1}


@pytest.mark.parametrize("cards", [[7, 11], [6, 10, 15], [4, 9, 13, 20], [15, 30, 40, 50, 90, 100, 200]])
def test_dominance_bounds_keep_every_optimum_reachable(cards):
    # with the bounds the solver must still match the unbounded DP reference
    for amount in range(min(cards), 260):
        r = SOLVER.solve(cards, amount)
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == reference(cards, amount), amount


def test_performance_worst_cases():
    # each must be well under the 2 s budget. Before the presolves: yummy 9999 took ~68 s,
    # victory 2086-2089 and shufersal 5425-5428 took 1.2-1.5 s (found by a 1..10000 sweep).
    for brand_id, amount in [("king", 10000), ("yummy", 9999), ("victory", 9999), ("shufersal", 9999), ("be", 9999),
                             ("victory", 2089), ("shufersal", 5425)]:
        t = time.perf_counter()
        r = SOLVER.solve(BRANDS[brand_id]["cards"], amount)
        assert time.perf_counter() - t < 1.0, (brand_id, amount)
        assert r["method"] == "ilp"  # the ILP proved these itself, no fallback


# ---- robustness: time limit, DP fallback, concurrency (alice's requirement) ----
def reference_table(cards: list[int], limit: int):
    """DP once per store; returns f(B) -> (largest reachable sum <= B, fewest cards for it)."""
    inf = 10**9
    fewest = [inf] * (limit + 1)
    fewest[0] = 0
    for s in range(1, limit + 1):
        for c in cards:
            if c <= s and fewest[s - c] + 1 < fewest[s]:
                fewest[s] = fewest[s - c] + 1
    best, cur = [0] * (limit + 1), 0
    for s in range(limit + 1):
        if fewest[s] < inf:
            cur = s
        best[s] = cur
    return lambda b: (best[b], fewest[best[b]])


@pytest.mark.parametrize("brand_id", list(BRANDS))
def test_dp_fallback_matches_reference(brand_id):
    cards = BRANDS[brand_id]["cards"]
    ref = reference_table(cards, 10000)
    for amount in list(range(cards[0], 400)) + [2089, 5425, 9999, 10000]:
        counts = solve_dp(cards, amount)
        used = sum(c * k for c, k in counts.items())
        assert (used, sum(counts.values())) == ref(amount), amount


def test_cbc_gets_the_time_limit(monkeypatch):
    seen = {}
    real = pulp.PULP_CBC_CMD

    def spy(**kwargs):
        seen.update(kwargs)
        return real(**kwargs)

    monkeypatch.setattr(pulp, "PULP_CBC_CMD", spy)
    assert CardSolver().solve([15, 20], 35)["method"] == "ilp"
    assert seen == {"msg": 0, "timeLimit": 5}


@pytest.mark.parametrize("status,sol_status", [
    (pulp.LpStatusOptimal, pulp.LpSolutionIntegerFeasible),   # what PuLP reports on a time-limit stop
    (pulp.LpStatusNotSolved, pulp.LpSolutionNoSolutionFound),
    (pulp.LpStatusUndefined, pulp.LpSolutionNoSolutionFound),
])
def test_unproven_cbc_result_falls_back_to_dp(monkeypatch, status, sol_status):
    real_solve = pulp.LpProblem.solve

    def fake_solve(self, solver=None, **kwargs):
        real_solve(self, solver, **kwargs)
        self.status, self.sol_status = status, sol_status

    monkeypatch.setattr(pulp.LpProblem, "solve", fake_solve)
    cards = BRANDS["shufersal"]["cards"]
    for amount in [53, 60, 285, 5425, 9999]:
        r = CardSolver().solve(cards, amount)
        assert r["method"] == "dp"
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == reference(cards, amount)


def test_cbc_crash_falls_back_to_dp(monkeypatch):
    def broken(**kwargs):
        raise pulp.PulpSolverError("cbc binary missing")

    monkeypatch.setattr(pulp, "PULP_CBC_CMD", broken)
    r = CardSolver().solve(BRANDS["yummy"]["cards"], 9999)
    assert r["method"] == "dp" and r["used"] == 9990 and r["numCards"] == 27


def test_api_answers_through_fallback(monkeypatch):
    def broken(**kwargs):
        raise pulp.PulpSolverError("cbc binary missing")

    monkeypatch.setattr(pulp, "PULP_CBC_CMD", broken)
    client = create_app().test_client()
    r = client.post("/optimize", json={"brand": "shufersal", "amount": 53.5})
    assert r.status_code == 200
    assert r.get_json()["data"]["cards"] == [{"value": 50, "count": 1}]


def test_concurrent_solves_do_not_interfere():
    # 16 threads, each its own LpProblem and CBC temp files; every answer must be exact
    rng = random.Random(7)
    refs = {bid: reference_table(b["cards"], 10000) for bid, b in BRANDS.items()}
    jobs = [(bid, rng.randint(1, 10000)) for bid in BRANDS for _ in range(30)]

    def one(job):
        bid, amount = job
        return job, SOLVER.solve(BRANDS[bid]["cards"], amount)

    with ThreadPoolExecutor(max_workers=16) as pool:
        results = list(pool.map(one, jobs))
    for (bid, amount), r in results:
        cards = BRANDS[bid]["cards"]
        if amount < cards[0]:
            assert r["status"] == "below_minimum"
            continue
        check_invariants(cards, amount, r)
        assert (r["used"], r["numCards"]) == refs[bid](amount), (bid, amount)
        assert r["method"] == "ilp"


def test_concurrent_http_requests():
    app = create_app()
    rng = random.Random(11)
    refs = {bid: reference_table(b["cards"], 10000) for bid, b in BRANDS.items()}
    jobs = [(bid, rng.randint(100, 10000)) for bid in BRANDS for _ in range(10)]

    def one(job):
        bid, amount = job
        return job, app.test_client().post("/optimize", json={"brand": bid, "amount": amount})

    with ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(one, jobs))
    for (bid, amount), resp in results:
        assert resp.status_code == 200
        d = resp.get_json()["data"]
        assert d["brand"] == bid and d["amount"] == amount
        assert (d["used"], d["numCards"]) == refs[bid](amount), (bid, amount)


# ---- amount validation and number formatting (pure functions behind POST /optimize) ----
@pytest.mark.parametrize("value,message", [
    (None, "יש להזין סכום"), ("", "יש להזין סכום"), ("  ", "יש להזין סכום"),
    ("abc", "יש להזין מספר, למשל 53 או 53.5"), ("53", "יש להזין מספר, למשל 53 או 53.5"),
    (True, "יש להזין מספר, למשל 53 או 53.5"), (False, "יש להזין מספר, למשל 53 או 53.5"),
    ([], "יש להזין מספר, למשל 53 או 53.5"), ({}, "יש להזין מספר, למשל 53 או 53.5"),
    (float("nan"), "יש להזין מספר, למשל 53 או 53.5"), (float("inf"), "יש להזין מספר, למשל 53 או 53.5"),
    (float("-inf"), "יש להזין מספר, למשל 53 או 53.5"),
    (14.999, "יש להזין מספר, למשל 53 או 53.5"), (53.001, "יש להזין מספר, למשל 53 או 53.5"),
    (-0.001, "יש להזין מספר, למשל 53 או 53.5"), (10000.001, "יש להזין מספר, למשל 53 או 53.5"),
    (1e-05, "יש להזין מספר, למשל 53 או 53.5"),
    (0, "הסכום חייב להיות גדול מ-0"), (-0.0, "הסכום חייב להיות גדול מ-0"),
    (-5, "הסכום חייב להיות גדול מ-0"), (-0.01, "הסכום חייב להיות גדול מ-0"),
    (10000.01, "הסכום המקסימלי הוא ₪10,000"), (50000, "הסכום המקסימלי הוא ₪10,000"),
    (10**400, "הסכום המקסימלי הוא ₪10,000"),
])
def test_validate_amount_errors(value, message):
    with pytest.raises(ValidationError) as e:
        validate_amount({"amount": value})
    assert e.value.message == message and e.value.status == 400


def test_validate_amount_missing_key():
    with pytest.raises(ValidationError) as e:
        validate_amount({})
    assert e.value.message == "יש להזין סכום"


@pytest.mark.parametrize("value", [10000, 10000.0, 0.01, 53, 53.5])
def test_validate_amount_accepts(value):
    expected = Decimal(repr(value)) if isinstance(value, float) else Decimal(value)
    assert validate_amount({"amount": value}) == expected


@pytest.mark.parametrize("brand,amount,wasted_json", [
    ("shufersal", 53.3, "3.3"), ("shufersal", 53.5, "3.5"), ("shufersal", 53, "3"), ("be", 100.1, "0.1"),
    ("be", 0.3, "0.3"), ("yummy", 9999.99, "9.99"), ("victory", 14.99, "14.99"), ("king", 10000.0, "0"),
    ("shufersal", 1000.07, "0.07"), ("shufersal", 15.1, "0.1"),
])
def test_wasted_has_no_float_noise(brand, amount, wasted_json):
    assert json.dumps(run(brand, amount)["wasted"]) == wasted_json


def test_whole_float_amount_echoes_as_int():
    d = run("shufersal", 53.0)
    assert json.dumps(d["amount"]) == "53" and json.dumps(d["wasted"]) == "3"


# ---- brands.json ----
def test_brands_match_product_spec():
    expected = [
        ("be", "BE", "שופרסל פארם", [50, 100]),
        ("victory", "ויקטורי", None, [15, 30, 40, 50, 90, 100, 200]),
        ("nitzat", "ניצת הדובדבן", None, [20, 30, 40, 50, 90, 100, 150]),
        ("yummy", "יאמי", None, [40, 100, 150, 200, 300, 400]),
        ("shefa", "שפע ברכת השם", None, [20, 30, 40, 50, 90, 100, 200]),
        ("shufersal", "שופרסל", None, [15, 20, 30, 40, 50, 100, 200]),
        ("king", "קינג סטור", None, [20, 30, 40, 50, 100, 200]),
    ]
    assert [(b["id"], b["name"], b["subtitle"], b["cards"]) for b in load_brands()] == expected


@pytest.mark.parametrize("content", [
    "[]", "{}", "not json",
    '[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": []}]',
    '[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": [0]}]',
    '[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": [10, 10]}]',
    '[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": [true]}]',
    '[{"id": "a", "name": "", "icon": "x", "color": "#000000", "cards": [10]}]',
    '[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": [10]},'
    ' {"id": "a", "name": "B", "icon": "x", "color": "#000000", "cards": [10]}]',
])
def test_load_brands_rejects_invalid_file(tmp_path, content):
    p = tmp_path / "brands.json"
    p.write_text(content, encoding="utf-8")
    with pytest.raises(ValueError):
        load_brands(p)


def test_load_brands_sorts_cards(tmp_path):
    p = tmp_path / "brands.json"
    p.write_text('[{"id": "a", "name": "A", "icon": "x", "color": "#000000", "cards": [100, 20, 50]}]', encoding="utf-8")
    assert load_brands(p)[0]["cards"] == [20, 50, 100]


@pytest.mark.parametrize("value,expected", [
    (None, "*"), ("", "*"), (" , ", "*"),
    ("https://a.netlify.app", ["https://a.netlify.app"]),
    ("https://a.netlify.app, http://localhost:5173", ["https://a.netlify.app", "http://localhost:5173"]),
])
def test_parse_origins(value, expected):
    assert parse_origins(value) == expected
