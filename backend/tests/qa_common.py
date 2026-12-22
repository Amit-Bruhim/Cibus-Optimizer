"""Shared QA helpers (owner: ella).

Independent of almog's code: store data is copied from docs/PRODUCT.md
section 4 and the reference optimum is computed by a plain DP here.
Nothing in this file imports solver.py or reads brands.json.
"""
import json
import os
import sys
from decimal import Decimal
from functools import lru_cache

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.dirname(HERE)
for p in (HERE, BACKEND):
    if p not in sys.path:
        sys.path.insert(0, p)

# ---- PRODUCT.md section 4, in display order (ids from docs/API.md) ----
STORES = [
    # id, name, subtitle, card values
    ("be", "BE", "שופרסל פארם", [50, 100]),
    ("victory", "ויקטורי", None, [15, 30, 40, 50, 90, 100, 200]),
    ("nitzat", "ניצת הדובדבן", None, [20, 30, 40, 50, 90, 100, 150]),
    ("yummy", "יאמי", None, [40, 100, 150, 200, 300, 400]),
    ("shefa", "שפע ברכת השם", None, [20, 30, 40, 50, 90, 100, 200]),
    ("shufersal", "שופרסל", None, [15, 20, 30, 40, 50, 100, 200]),
    ("king", "קינג סטור", None, [20, 30, 40, 50, 100, 200]),
]
CARDS = {sid: cards for sid, _, _, cards in STORES}

# ---- PRODUCT.md section 7 ----
ERR_NO_STORE = "יש לבחור חנות"
ERR_EMPTY = "יש להזין סכום"
ERR_NAN = "יש להזין מספר, למשל 53 או 53.5"
ERR_NOT_POSITIVE = "הסכום חייב להיות גדול מ-0"
ERR_TOO_LARGE = "הסכום המקסימלי הוא ₪10,000"
ERR_UNKNOWN_STORE = "החנות לא נמצאה. נסו לרענן את הדף."
ERR_GENERIC = "משהו השתבש בחישוב. נסו שוב."

INF = 10**9
ORACLE_LIMIT = 10000


@lru_cache(maxsize=None)
def _min_cards_table(cards: tuple) -> tuple:
    """best[s] = fewest cards summing exactly to s (INF if unreachable)."""
    best = [INF] * (ORACLE_LIMIT + 1)
    best[0] = 0
    for s in range(1, ORACLE_LIMIT + 1):
        m = INF
        for c in cards:
            if c <= s and best[s - c] + 1 < m:
                m = best[s - c] + 1
        best[s] = m
    return tuple(best)


def oracle(store_id: str, whole_amount: int):
    """(used, num_cards): max reachable sum <= amount, then fewest cards for it."""
    table = _min_cards_table(tuple(sorted(CARDS[store_id])))
    for used in range(whole_amount, -1, -1):
        if table[used] < INF:
            return used, table[used]
    return 0, 0


def is_int(x) -> bool:
    return isinstance(x, int) and not isinstance(x, bool)


def dec(x) -> Decimal:
    """Exact decimal of what the JSON carried (repr of a float is its shortest form)."""
    return Decimal(repr(x)) if isinstance(x, float) else Decimal(x)


def post(client, body, content_type="application/json"):
    """body: dict/list -> JSON-encoded; str -> sent raw."""
    raw = body if isinstance(body, (str, bytes)) else json.dumps(body, ensure_ascii=False)
    return client.post("/optimize", data=raw, content_type=content_type)


def get_json(resp):
    return json.loads(resp.get_data(as_text=True))


def check_error(resp, status: int, message: str):
    body = get_json(resp)
    assert resp.status_code == status, (resp.status_code, body)
    assert body.get("success") is False, body
    assert body.get("error") == message, body
    assert "data" not in body, body


def check_success(resp) -> dict:
    body = get_json(resp)
    assert resp.status_code == 200, (resp.status_code, body)
    assert body.get("success") is True, body
    data = body["data"]
    assert data["status"] in ("ok", "below_minimum"), data
    assert "wasted" in data, data
    return data


def check_common(data: dict, store_id: str, amount):
    """Fields shared by ok and below_minimum (API.md types and echoes)."""
    assert set(data) == {"status", "brand", "amount", "cards", "used", "wasted", "numCards", "minCard"}, \
        f"fields differ from API.md v3: {sorted(data)}"
    assert data["brand"] == store_id, data
    assert dec(data["amount"]) == dec(amount), data
    if dec(amount) == dec(amount).to_integral_value():
        assert is_int(data["amount"]), f"whole amount should be an int: {data['amount']!r}"
    assert is_int(data["used"]) and is_int(data["numCards"]) and is_int(data["minCard"]), data
    assert data["minCard"] == min(CARDS[store_id]), data
    # M2 #7: wasted = amount - used, exactly, 2 decimals, no float noise
    expected_wasted = dec(amount) - data["used"]
    assert dec(data["wasted"]) == expected_wasted, (data["wasted"], expected_wasted)
    if expected_wasted == expected_wasted.to_integral_value():
        assert is_int(data["wasted"]), f"whole wasted should be an int: {data['wasted']!r}"


def check_ok(data: dict, store_id: str, amount):
    """M2 #4-7 invariants, API.md v3: cards = [{value, count}], largest value first."""
    assert data["status"] == "ok", data
    assert "breakdown" not in data, "API v3 removed breakdown"
    check_common(data, store_id, amount)
    cards = data["cards"]
    assert isinstance(cards, list) and cards, data
    values = set(CARDS[store_id])
    total = 0
    count_sum = 0
    for item in cards:
        assert isinstance(item, dict) and set(item) == {"value", "count"}, item
        value, count = item["value"], item["count"]
        assert is_int(value) and value in values, f"{value!r} is not a {store_id} card"  # #4
        assert is_int(count) and count >= 1, item                                       # #4
        total += value * count
        count_sum += count
    order = [item["value"] for item in cards]
    assert order == sorted(set(order), reverse=True), f"not largest-first / duplicate values: {order}"
    assert data["used"] == total, data                                 # #5
    assert dec(data["used"]) <= dec(amount), data                      # #5
    assert data["numCards"] == count_sum, data                         # #6


def check_below_min(data: dict, store_id: str, amount):
    """M2 #40."""
    assert data["status"] == "below_minimum", data
    check_common(data, store_id, amount)
    assert data["cards"] == [], data
    assert "breakdown" not in data, "API v3 removed breakdown"
    assert data["used"] == 0, data
    assert data["numCards"] == 0, data
    assert dec(data["wasted"]) == dec(amount), data


def mix_of(data: dict) -> dict:
    return {item["value"]: item["count"] for item in data["cards"]}
