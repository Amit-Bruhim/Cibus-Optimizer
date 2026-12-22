# =============================================================================
# app.py: Flask HTTP API for the Cibus card optimizer
#   GET  /health    warm-up / liveness ping (Render free tier sleeps)
#   GET  /brands    all stores from brands.json, in display order
#   POST /optimize  {brand, amount} -> best mix of gift cards
# Contract: docs/API.md. Responses: {success, data} / {success: false, error}.
# =============================================================================

import json
import math
import os
import re
from decimal import ROUND_FLOOR, ROUND_HALF_UP, Decimal
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from solver import CardSolver

MAX_AMOUNT = 10000
BRANDS_PATH = Path(__file__).with_name("brands.json")

# Hebrew copy from docs/PRODUCT.md section 7
ERR_STORE = "יש לבחור חנות"
ERR_EMPTY = "יש להזין סכום"
ERR_NAN = "יש להזין מספר, למשל 53 או 53.5"
ERR_NON_POSITIVE = "הסכום חייב להיות גדול מ-0"
ERR_TOO_LARGE = "הסכום המקסימלי הוא ₪10,000"
ERR_UNKNOWN_STORE = "החנות לא נמצאה. נסו לרענן את הדף."
ERR_SERVER = "משהו השתבש בחישוב. נסו שוב."

AGOROT = Decimal("0.01")


class ValidationError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def load_brands(path: Path = BRANDS_PATH) -> list[dict]:
    """Load and check brands.json. Raises ValueError if the file is invalid."""
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    if not isinstance(raw, list) or not raw:
        raise ValueError("brands.json must be a non-empty list")

    brands, seen = [], set()
    for b in raw:
        bid = b.get("id") if isinstance(b, dict) else None
        if not isinstance(bid, str) or not bid or bid in seen:
            raise ValueError(f"brands.json: missing or duplicate id: {bid!r}")
        cards = b.get("cards")
        if (not isinstance(cards, list) or not cards
                or any(not isinstance(c, int) or isinstance(c, bool) or c <= 0 for c in cards)
                or len(set(cards)) != len(cards)):
            raise ValueError(f"brands.json: {bid}: cards must be unique positive integers")
        for key in ("name", "icon", "color"):
            if not isinstance(b.get(key), str) or not b[key]:
                raise ValueError(f"brands.json: {bid}: {key} is required")
        seen.add(bid)
        brands.append({
            "id": bid,
            "name": b["name"],
            "subtitle": b.get("subtitle") or None,
            "icon": b["icon"],
            "color": b["color"],
            "cards": sorted(cards),
        })
    return brands


ORIGIN_RE = re.compile(r"^https?://[a-z0-9.-]+(:\d+)?$")


def parse_origins(value: str | None) -> str | list[str]:
    """
    ALLOWED_ORIGINS: comma-separated list; unset or empty means '*' (local).
    Entries are normalized the way browsers send Origin: lowercase, no trailing '/'
    (a URL pasted from the address bar works). Anything else that isn't a bare
    scheme://host[:port] raises ValueError, so a bad value fails at startup instead
    of silently blocking every request from the real site.
    """
    origins = []
    for raw in (value or "").split(","):
        origin = raw.strip().rstrip("/").lower()
        if not origin:
            continue
        if origin != "*" and not ORIGIN_RE.match(origin):
            raise ValueError(f"ALLOWED_ORIGINS: not an origin (scheme://host[:port]): {raw.strip()!r}")
        origins.append(origin)
    if not origins or "*" in origins:
        return "*"
    return origins


def to_json_number(d: Decimal) -> int | float:
    """Decimal -> int when whole (3), else float without noise (3.3)."""
    return int(d) if d == d.to_integral_value() else float(d)


def parse_body() -> dict:
    try:
        body = json.loads(request.get_data(cache=False))
    except (ValueError, RecursionError):  # bad JSON, bad UTF-8, absurd nesting
        raise ValidationError(ERR_SERVER)
    if not isinstance(body, dict):
        raise ValidationError(ERR_SERVER)
    return body


def validate_brand_id(body: dict) -> str:
    brand = body.get("brand")
    if not isinstance(brand, str) or not brand.strip():
        raise ValidationError(ERR_STORE)
    return brand


def validate_amount(body: dict) -> Decimal:
    """Returns the amount as an exact Decimal. Booleans are never numbers."""
    amount = body.get("amount")
    if amount is None or (isinstance(amount, str) and not amount.strip()):
        raise ValidationError(ERR_EMPTY)
    if isinstance(amount, bool) or not isinstance(amount, (int, float)):
        raise ValidationError(ERR_NAN)
    if isinstance(amount, float) and not math.isfinite(amount):
        raise ValidationError(ERR_NAN)
    # repr() gives the shortest decimal for a float (53.3 -> "53.3"), so no float noise
    exact = Decimal(amount) if isinstance(amount, int) else Decimal(repr(amount))
    if exact.as_tuple().exponent < -2:  # more than 2 decimals (agorot), e.g. 14.999
        raise ValidationError(ERR_NAN)
    if exact <= 0:
        raise ValidationError(ERR_NON_POSITIVE)
    if exact > MAX_AMOUNT:
        raise ValidationError(ERR_TOO_LARGE)
    return exact


def optimize(brand: dict, amount: Decimal, solver: CardSolver) -> dict:
    whole = int(amount.to_integral_value(rounding=ROUND_FLOOR))
    result = solver.solve(brand["cards"], whole)
    used = result["used"]
    wasted = (amount - used).quantize(AGOROT, rounding=ROUND_HALF_UP)
    return {
        "status": result["status"],
        "brand": brand["id"],
        "amount": to_json_number(amount),
        # ordered array, largest value first (DECISIONS.md: an object would lose the order)
        "cards": [{"value": v, "count": k} for v, k in sorted(result["cards"].items(), reverse=True)],
        "used": used,
        "wasted": to_json_number(wasted),
        "numCards": result["numCards"],
        "minCard": brand["cards"][0],
    }


def create_app(brands: list[dict] | None = None, allowed_origins: str | None = None) -> Flask:
    brands = brands if brands is not None else load_brands()
    brands_by_id = {b["id"]: b for b in brands}
    solver = CardSolver()

    app = Flask(__name__)
    app.json.ensure_ascii = False  # send Hebrew as real characters
    app.json.sort_keys = False     # keep the documented field order
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024

    origins = parse_origins(allowed_origins if allowed_origins is not None else os.getenv("ALLOWED_ORIGINS"))
    if origins == "*" and os.getenv("RENDER"):  # Render sets RENDER=true on its instances
        app.logger.warning("ALLOWED_ORIGINS is not set: CORS allows every origin. "
                           "Set it to the Netlify URL in render.yaml or the Render dashboard (M4 #7).")
    CORS(app, origins=origins, methods=["GET", "POST", "OPTIONS"])

    def fail(message: str, status: int):
        return jsonify({"success": False, "error": message}), status

    @app.errorhandler(ValidationError)
    def handle_validation(e: ValidationError):
        return fail(e.message, e.status)

    @app.errorhandler(HTTPException)
    def handle_http(e: HTTPException):  # unknown path, wrong method, body too large...
        return fail(ERR_SERVER, e.code or 500)

    @app.errorhandler(Exception)
    def handle_unexpected(e: Exception):
        app.logger.exception("unexpected error")
        return fail(ERR_SERVER, 500)

    @app.get("/health")
    def health():
        return jsonify({"success": True, "data": {"status": "ok"}}), 200

    @app.get("/brands")
    def get_brands():
        return jsonify({"success": True, "data": brands}), 200

    @app.post("/optimize")
    def post_optimize():
        body = parse_body()
        brand_id = validate_brand_id(body)
        amount = validate_amount(body)
        brand = brands_by_id.get(brand_id)
        if brand is None:
            raise ValidationError(ERR_UNKNOWN_STORE, 404)
        return jsonify({"success": True, "data": optimize(brand, amount, solver)}), 200

    return app


# gunicorn app:app imports this
app = create_app()

if __name__ == "__main__":
    # Only for `python app.py` (not gunicorn). Debug stays off: the Werkzeug debugger runs code.
    port = int(os.getenv("PORT", "5001"))
    host = os.getenv("HOST", "127.0.0.1")
    app.run(host=host, port=port, threaded=True)
