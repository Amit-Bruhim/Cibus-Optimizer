"""M2 #8: optimality against an independent DP oracle (owner: ella).

Every store x every whole amount 1..1000 goes through POST /optimize and is
compared with qa_common.oracle (own DP, no backend imports). Every response is
also checked against the #4-7 / #40 invariants. A sample above 1000 up to the
10,000 cap is checked the same way.
"""
import pytest

import qa_common as q
from qa_common import STORES, check_below_min, check_ok, check_success, post

from app import app as flask_app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def _check_amount(client, store, amount):
    data = check_success(post(client, {"brand": store, "amount": amount}))
    used, num = q.oracle(store, int(amount))
    if int(amount) < min(q.CARDS[store]):
        check_below_min(data, store, amount)
        return None
    check_ok(data, store, amount)
    if (data["used"], data["numCards"]) != (used, num):
        return f"{store} {amount}: got used={data['used']} cards={data['numCards']} {data['cards']}, oracle used={used} cards={num}"
    return None


def test_oracle_self_check():
    """The oracle reproduces PRODUCT.md rows computed by hand (guards the oracle itself)."""
    assert q.oracle("shufersal", 60) == (60, 2)
    assert q.oracle("shufersal", 35) == (35, 2)
    assert q.oracle("yummy", 130) == (120, 3)
    assert q.oracle("be", 149) == (100, 1)
    assert q.oracle("shefa", 210) == (210, 3)
    assert q.oracle("victory", 95) == (95, 3)
    assert q.oracle("king", 10000) == (10000, 50)
    assert q.oracle("yummy", 35) == (0, 0)


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_every_whole_amount_1_to_1000(client, store):
    failures = [f for f in (_check_amount(client, store, a) for a in range(1, 1001)) if f]
    assert not failures, f"{len(failures)} non-optimal results, first ones:\n" + "\n".join(failures[:20])


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_sample_1001_to_10000(client, store):
    amounts = sorted(set(list(range(1001, 10001, 211)) + [9995, 9996, 9997, 9998, 9999, 10000]))
    failures = [f for f in (_check_amount(client, store, a) for a in amounts) if f]
    assert not failures, f"{len(failures)} non-optimal results:\n" + "\n".join(failures[:20])


# ---------------------------------------------------------------- DP fallback (API.md v3)
# DECISIONS 2026-12-22 "Solver robustness": if CBC fails, times out or can't prove
# optimality, an exact DP answers. CBC never fails in normal runs, so the fallback
# is forced here to check that path gives the same optimal answers through the API.
import solver as solver_module  # noqa: E402


@pytest.fixture(params=["cbc-unproven", "cbc-crash"])
def cbc_broken(request, monkeypatch):
    calls = {"n": 0}

    def unproven(self, *args, **kwargs):
        calls["n"] += 1
        return None

    def crash(self, *args, **kwargs):
        calls["n"] += 1
        raise RuntimeError("simulated CBC crash (QA)")

    monkeypatch.setattr(solver_module.CardSolver, "_solve_ilp",
                        unproven if request.param == "cbc-unproven" else crash)
    yield request.param
    assert calls["n"] > 0, "the simulated CBC failure was never reached"


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_fallback_every_whole_amount_1_to_1000(client, cbc_broken, store):
    failures = [f for f in (_check_amount(client, store, a) for a in range(1, 1001)) if f]
    assert not failures, f"[{cbc_broken}] {len(failures)} non-optimal:\n" + "\n".join(failures[:20])


@pytest.mark.parametrize("store", [s[0] for s in STORES])
def test_fallback_large_amounts_fast(client, cbc_broken, store):
    import time
    for amount in (10000, 9999.99, 9999, 9995, 7177, 5425, 2089):
        t0 = time.perf_counter()
        f = _check_amount(client, store, amount)
        elapsed = time.perf_counter() - t0
        assert f is None, f
        assert elapsed < 2.0, f"[{cbc_broken}] {store} {amount} took {elapsed:.2f}s"
