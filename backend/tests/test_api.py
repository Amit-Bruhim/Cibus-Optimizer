"""API tests for M2 (owner: ella). Criterion numbers refer to PRODUCT.md section 8, M2."""
import json
import time

import pytest

import qa_common as q
from qa_common import (CARDS, STORES, ERR_EMPTY, ERR_GENERIC, ERR_NAN, ERR_NO_STORE,
                       ERR_NOT_POSITIVE, ERR_TOO_LARGE, ERR_UNKNOWN_STORE,
                       check_below_min, check_error, check_ok, check_success, mix_of, post)

from app import app as flask_app  # noqa: E402  (backend/app.py, module-level app)


@pytest.fixture(scope="module")
def client():
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


# ---------------------------------------------------------------- #1, #2 endpoints
def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = q.get_json(r)
    assert body == {"success": True, "data": {"status": "ok"}}, body


def test_brands_exact_list(client):
    r = client.get("/brands")
    assert r.status_code == 200
    body = q.get_json(r)
    assert body["success"] is True
    got = [(b["id"], b["name"], b["subtitle"], b["cards"]) for b in body["data"]]
    assert got == STORES


def test_brands_field_shapes(client):
    data = q.get_json(client.get("/brands"))["data"]
    ids = [b["id"] for b in data]
    assert len(ids) == len(set(ids)) == 7
    for b in data:
        assert b["cards"] == sorted(b["cards"]), b
        assert all(q.is_int(c) and c > 0 for c in b["cards"]), b
        assert isinstance(b["icon"], str) and b["icon"], b
        assert isinstance(b["color"], str) and len(b["color"]) == 7 and b["color"][0] == "#", b
        int(b["color"][1:], 16)


def test_hebrew_sent_as_utf8_not_escaped(client):
    raw = client.get("/brands").get_data()
    assert "ויקטורי".encode("utf-8") in raw, raw[:200]
    assert b"\\u05" not in raw
    err = post(client, {"brand": "shufersal"}).get_data()
    assert ERR_EMPTY.encode("utf-8") in err, err


# ---------------------------------------------------------------- #9-39 example rows
OK, BM = "ok", "below_minimum"
ROWS = [
    # row, store, amount, status, accepted mixes, used, numCards
    (9, "shufersal", 53, OK, [{50: 1}], 50, 1),
    (10, "shufersal", 53.5, OK, [{50: 1}], 50, 1),
    (11, "shufersal", 53.3, OK, [{50: 1}], 50, 1),
    (12, "shufersal", 60, OK, [{40: 1, 20: 1}, {30: 2}], 60, 2),
    (13, "shufersal", 35, OK, [{20: 1, 15: 1}], 35, 2),
    (14, "shufersal", 15, OK, [{15: 1}], 15, 1),
    (15, "shufersal", 14, BM, None, 0, 0),
    (16, "shufersal", 0.5, BM, None, 0, 0),
    (17, "shufersal", 250, OK, [{200: 1, 50: 1}], 250, 2),
    (18, "shufersal", 1000, OK, [{200: 5}], 1000, 5),
    (19, "be", 149, OK, [{100: 1}], 100, 1),
    (20, "be", 150, OK, [{100: 1, 50: 1}], 150, 2),
    (21, "be", 49, BM, None, 0, 0),
    (22, "victory", 45, OK, [{30: 1, 15: 1}], 45, 2),
    (23, "victory", 25, OK, [{15: 1}], 15, 1),
    (24, "victory", 95, OK, [{50: 1, 30: 1, 15: 1}, {40: 2, 15: 1}], 95, 3),
    (25, "victory", 290, OK, [{200: 1, 90: 1}], 290, 2),
    (26, "victory", 14.99, BM, None, 0, 0),
    (27, "nitzat", 170, OK, [{150: 1, 20: 1}], 170, 2),
    (28, "nitzat", 25, OK, [{20: 1}], 20, 1),
    (29, "nitzat", 19, BM, None, 0, 0),
    (30, "yummy", 35, BM, None, 0, 0),
    (31, "yummy", 90, OK, [{40: 2}], 80, 2),
    (32, "yummy", 130, OK, [{40: 3}], 120, 3),
    (33, "yummy", 250, OK, [{150: 1, 100: 1}], 250, 2),
    (34, "yummy", 450, OK, [{300: 1, 150: 1}], 450, 2),
    (35, "shefa", 130, OK, [{100: 1, 30: 1}, {90: 1, 40: 1}], 130, 2),
    (36, "shefa", 210, OK, [{100: 1, 90: 1, 20: 1}, {90: 2, 30: 1}], 210, 3),
    (37, "king", 70, OK, [{50: 1, 20: 1}, {40: 1, 30: 1}], 70, 2),
    (38, "king", 15, BM, None, 0, 0),
    (39, "king", 10000, OK, [{200: 50}], 10000, 50),
    # stress cases from PRODUCT.md 6.4 (4 card values)
    ("S1", "victory", 345, OK, [{200: 1, 100: 1, 30: 1, 15: 1}, {200: 1, 90: 1, 40: 1, 15: 1}], 345, 4),
    ("S2", "shufersal", 285, OK, [{200: 1, 50: 1, 20: 1, 15: 1}, {200: 1, 40: 1, 30: 1, 15: 1}], 285, 4),
]


@pytest.mark.parametrize("row,store,amount,status,mixes,used,num", ROWS, ids=[str(r[0]) for r in ROWS])
def test_example_row(client, row, store, amount, status, mixes, used, num):
    t0 = time.perf_counter()
    r = post(client, {"brand": store, "amount": amount})
    elapsed = time.perf_counter() - t0
    data = check_success(r)
    assert data["status"] == status, data
    if status == OK:
        check_ok(data, store, amount)
        assert mix_of(data) in mixes, f"row {row}: got {mix_of(data)}, accepted {mixes}"
        assert data["used"] == used and data["numCards"] == num, data
    else:
        check_below_min(data, store, amount)
    assert elapsed < 2.0, f"row {row} took {elapsed:.2f}s"   # #47


def test_wasted_exact_values(client):
    """#7: no float noise. Expected wasted = amount - oracle used, as exact decimals."""
    for amount in [53.3, 53.5, 53.1, 50.07, 66.6, 9999.99, 0.29, 14.99, 1000.1, 123.45]:
        body = post(client, {"brand": "shufersal", "amount": amount}).get_data(as_text=True)
        data = json.loads(body)["data"]
        used, _ = q.oracle("shufersal", int(amount))
        expected = str(q.dec(amount) - used)
        assert repr(data["wasted"]) == expected, (amount, data["wasted"], expected)
        assert '"wasted":' + expected in body.replace(" ", ""), body


def test_whole_amount_sent_as_float_echoes_int(client):
    """API.md: whole values are sent as integers (3, not 3.0)."""
    data = check_success(post(client, '{"brand":"shufersal","amount":53.0}'))
    check_ok(data, "shufersal", 53)


def test_exponent_json_number_is_a_number(client):
    """1e2 in JSON is a number (100). Only the frontend rejects the text '1e3'."""
    data = check_success(post(client, '{"brand":"shufersal","amount":1e2}'))
    check_ok(data, "shufersal", 100)


@pytest.mark.parametrize("content_type", ["text/plain", "application/x-www-form-urlencoded", None])
def test_content_type_not_required(client, content_type):
    """API.md v2: the body is parsed as JSON whatever the Content-Type header says."""
    raw = '{"brand":"shufersal","amount":53}'
    r = client.post("/optimize", data=raw, content_type=content_type) if content_type else client.post("/optimize", data=raw)
    check_ok(check_success(r), "shufersal", 53)


def test_extra_fields_ignored(client):
    data = check_success(post(client, {"brand": "shufersal", "amount": 53, "x": [1, 2], "cards": {"15": 99}}))
    check_ok(data, "shufersal", 53)
    assert mix_of(data) == {50: 1}


def test_repeated_request_is_stable(client):
    for _ in range(5):
        data = check_success(post(client, {"brand": "shufersal", "amount": 60}))
        check_ok(data, "shufersal", 60)
        assert mix_of(data) in ([{40: 1, 20: 1}, {30: 2}])


# ---------------------------------------------------------------- #42a two decimals
def test_two_decimals_accepted_below_minimum_sweep(client):
    """Every 2-decimal amount 0.01..20.00 at a store whose smallest card is 40."""
    for cents in range(1, 2001):
        amount = cents / 100
        if cents % 100 == 0:
            amount = cents // 100
        data = check_success(post(client, {"brand": "yummy", "amount": amount}))
        check_below_min(data, "yummy", amount)


SPREAD = [15.01, 15.99, 20.05, 33.33, 99.99, 100.01, 123.45, 1000.1, 1234.56, 5000.5,
          7777.77, 9999.01, 9999.99, 9999.9, 0.01]


@pytest.mark.parametrize("amount", SPREAD)
def test_two_decimals_accepted_spread(client, amount):
    data = check_success(post(client, {"brand": "shufersal", "amount": amount}))
    used, num = q.oracle("shufersal", int(amount))
    if used == 0:
        check_below_min(data, "shufersal", amount)
    else:
        check_ok(data, "shufersal", amount)
        assert (data["used"], data["numCards"]) == (used, num), data


@pytest.mark.parametrize("raw", ["14.999", "53.001", "53.333", "53.0001", "0.001", "9999.999", "10000.001", "15.555"])
def test_amount_too_many_decimals(client, raw):
    check_error(post(client, '{"brand":"shufersal","amount":%s}' % raw), 400, ERR_NAN)


# ---------------------------------------------------------------- #41-46 validation
@pytest.mark.parametrize("amount_json", [None, "null", '""', '" "', '"   "'],
                         ids=["missing", "null", "empty", "space", "spaces"])
def test_amount_missing(client, amount_json):
    raw = '{"brand":"shufersal"}' if amount_json is None else '{"brand":"shufersal","amount":%s}' % amount_json
    check_error(post(client, raw), 400, ERR_EMPTY)


@pytest.mark.parametrize("amount_json", ['"abc"', '"53"', '"53.5"', '" 53 "', "true", "false", "[]", "[53]",
                                         "{}", '{"v":53}', "NaN", "Infinity", "-Infinity", "1e400", '"1e3"'])
def test_amount_not_number(client, amount_json):
    check_error(post(client, '{"brand":"shufersal","amount":%s}' % amount_json), 400, ERR_NAN)


@pytest.mark.parametrize("amount_json", ["0", "0.0", "-0", "-5", "-0.01", "-10000", "-50000"])
def test_amount_not_positive(client, amount_json):
    check_error(post(client, '{"brand":"shufersal","amount":%s}' % amount_json), 400, ERR_NOT_POSITIVE)


@pytest.mark.parametrize("amount_json", ["10000.01", "10001", "50000", "1e5", "100000000000000000000000"])
def test_amount_cap(client, amount_json):
    check_error(post(client, '{"brand":"shufersal","amount":%s}' % amount_json), 400, ERR_TOO_LARGE)


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_amount_cap_exactly_10000_valid_and_fast(client, store):
    """#49 and #47: 10000 is valid for every store, under 2 s, and optimal."""
    t0 = time.perf_counter()
    data = check_success(post(client, {"brand": store, "amount": 10000}))
    elapsed = time.perf_counter() - t0
    check_ok(data, store, 10000)
    assert (data["used"], data["numCards"]) == q.oracle(store, 10000), data
    assert elapsed < 2.0, f"{store} 10000 took {elapsed:.2f}s"


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_hard_large_amounts_fast_and_optimal(client, store):
    """Amounts near the cap that are not a multiple of the largest card."""
    for amount in (9999, 9999.99, 9989, 9971, 9013):
        t0 = time.perf_counter()
        data = check_success(post(client, {"brand": store, "amount": amount}))
        elapsed = time.perf_counter() - t0
        check_ok(data, store, amount)
        assert (data["used"], data["numCards"]) == q.oracle(store, int(amount)), (store, amount, data)
        assert elapsed < 2.0, f"{store} {amount} took {elapsed:.2f}s"


FORMER_SLOW = ([("yummy", a) for a in (9991, 9995, 9999, 9999.99)]
               + [("victory", a) for a in (2086, 2087, 2088, 2089)]
               + [("shufersal", a) for a in (5425, 5426, 5427, 5428)])


@pytest.mark.parametrize("store,amount", FORMER_SLOW)
def test_former_slow_cases_fast_and_optimal(client, store, amount):
    """#47: cases that took 1.2-68 s before almog's presolve (reported 2026-12-22)."""
    t0 = time.perf_counter()
    data = check_success(post(client, {"brand": store, "amount": amount}))
    elapsed = time.perf_counter() - t0
    check_ok(data, store, amount)
    assert (data["used"], data["numCards"]) == q.oracle(store, int(amount)), data
    assert elapsed < 2.0, f"{store} {amount} took {elapsed:.2f}s"


@pytest.mark.parametrize("brand_json",[None, "null", '""', '" "', "5", "[]", '["shufersal"]', "{}", "true"],
                         ids=["missing", "null", "empty", "space", "number", "list", "list-id", "object", "bool"])
def test_brand_missing(client, brand_json):
    raw = '{"amount":53}' if brand_json is None else '{"brand":%s,"amount":53}' % brand_json
    check_error(post(client, raw), 400, ERR_NO_STORE)


@pytest.mark.parametrize("brand", ["rami-levy", "Shufersal", "SHUFERSAL", "שופרסל", "be;drop", "__proto__"])
def test_brand_unknown(client, brand):
    check_error(post(client, {"brand": brand, "amount": 53}), 404, ERR_UNKNOWN_STORE)


@pytest.mark.parametrize("raw", ["not json", "{bad", "", "[]", "53", "null", '"x"', "true", '[{"brand":"shufersal","amount":53}]'],
                         ids=["text", "broken", "empty", "array", "number", "null", "string", "true", "array-of-obj"])
def test_bad_body(client, raw):
    check_error(post(client, raw), 400, ERR_GENERIC)
    # the server is still fine afterwards
    check_ok(check_success(post(client, {"brand": "shufersal", "amount": 53})), "shufersal", 53)


def test_bad_body_invalid_utf8(client):
    check_error(post(client, b'{"brand":"\xff\xfe","amount":53}'), 400, ERR_GENERIC)


# ---------------------------------------------------------------- #46a precedence
PRECEDENCE = [
    ("{}", 400, ERR_NO_STORE),                                            # dana's example
    ('{"brand":"rami-levy","amount":0}', 400, ERR_NOT_POSITIVE),          # dana's example
    ('{"brand":"","amount":"abc"}', 400, ERR_NO_STORE),                   # brand before amount
    ('{"brand":null,"amount":0}', 400, ERR_NO_STORE),
    ('{"amount":50000}', 400, ERR_NO_STORE),
    ('{"brand":"rami-levy"}', 400, ERR_EMPTY),                            # amount missing before 404
    ('{"brand":"rami-levy","amount":""}', 400, ERR_EMPTY),
    ('{"brand":"rami-levy","amount":"abc"}', 400, ERR_NAN),               # not a number before 404
    ('{"brand":"rami-levy","amount":14.999}', 400, ERR_NAN),
    ('{"brand":"shufersal","amount":-0.001}', 400, ERR_NAN),              # >2 decimals before <= 0
    ('{"brand":"shufersal","amount":10000.001}', 400, ERR_NAN),           # >2 decimals before > cap
    ('{"brand":"rami-levy","amount":-5}', 400, ERR_NOT_POSITIVE),         # <= 0 before 404
    ('{"brand":"rami-levy","amount":50000}', 400, ERR_TOO_LARGE),         # > cap before 404
    ('{"brand":"rami-levy","amount":53}', 404, ERR_UNKNOWN_STORE),
]


@pytest.mark.parametrize("raw,status,message", PRECEDENCE)
def test_error_precedence(client, raw, status, message):
    check_error(post(client, raw), status, message)


# ---------------------------------------------------------------- other HTTP errors
def test_unknown_path_uses_envelope(client):
    check_error(client.get("/nope"), 404, ERR_GENERIC)


def test_wrong_method_uses_envelope(client):
    check_error(client.get("/optimize"), 405, ERR_GENERIC)


def test_body_over_16kb(client):
    raw = json.dumps({"brand": "shufersal", "amount": 53, "pad": "x" * 20000})
    check_error(post(client, raw), 413, ERR_GENERIC)


# ---------------------------------------------------------------- CORS (local default "*")
def test_cors_on_success_and_error(client):
    origin = {"Origin": "http://localhost:5173"}
    ok = client.post("/optimize", json={"brand": "shufersal", "amount": 53}, headers=origin)
    assert ok.headers.get("Access-Control-Allow-Origin") in ("*", "http://localhost:5173")
    for raw in ('{"brand":"shufersal"}', '{"brand":"rami-levy","amount":53}', "not json"):
        r = client.post("/optimize", data=raw, content_type="application/json", headers=origin)
        assert r.status_code in (400, 404)
        assert r.headers.get("Access-Control-Allow-Origin") in ("*", "http://localhost:5173"), (raw, dict(r.headers))


def test_cors_restricted_origin():
    """M4 #7, checked early: with ALLOWED_ORIGINS set, other origins get no ACAO, also on errors."""
    from app import create_app
    restricted = create_app(allowed_origins="https://x.netlify.app").test_client()
    good = restricted.post("/optimize", json={"brand": "shufersal", "amount": 53},
                           headers={"Origin": "https://x.netlify.app"})
    assert good.headers.get("Access-Control-Allow-Origin") == "https://x.netlify.app"
    for body in ({"brand": "shufersal", "amount": 53}, {"brand": "shufersal"}):
        r = restricted.post("/optimize", json=body, headers={"Origin": "https://example.com"})
        assert "Access-Control-Allow-Origin" not in r.headers, dict(r.headers)
    pre = restricted.options("/optimize", headers={"Origin": "https://example.com",
                                                   "Access-Control-Request-Method": "POST"})
    assert "Access-Control-Allow-Origin" not in pre.headers, dict(pre.headers)


def test_cors_preflight(client):
    r = client.options("/optimize", headers={
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type",
    })
    assert r.status_code in (200, 204), r.status_code
    assert r.headers.get("Access-Control-Allow-Origin") in ("*", "http://localhost:5173")
    assert "content-type" in r.headers.get("Access-Control-Allow-Headers", "").lower()
    methods = {m.strip().upper() for m in r.headers.get("Access-Control-Allow-Methods", "").split(",")}
    assert methods == {"GET", "POST", "OPTIONS"}, methods   # API.md v3
