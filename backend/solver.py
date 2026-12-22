# =============================================================================
# solver.py: CardSolver, the gift-card mix optimizer (ILP with PuLP + CBC)
# Goal 1: waste the least money (use as many whole shekels as possible).
# Goal 2: among the mixes that waste the least, use the fewest cards.
# Same approach as Rummikub-Champion core.py: a main objective plus a small
# (1/M) tie-breaker that can never outweigh one unit of the main objective.
# =============================================================================

import logging
import math
from functools import lru_cache

import pulp

log = logging.getLogger(__name__)


@lru_cache(maxsize=64)
def dominance_bounds(units: tuple[int, ...]) -> dict[int, int]:
    """
    For each card u except the largest: the most copies a fewest-cards mix can hold.

    If k copies of u (sum k·u) can be made with fewer than k cards, then any mix
    with >= k copies of u can be swapped to the same total with fewer cards, so it
    is never optimal. Hence n_u <= k-1 for the smallest such k. A k always exists:
    lcm(u, top) is reachable with lcm/top < lcm/u copies of the largest card.
    Depends only on the card set, so it is cached.
    """
    top = max(units)
    limit = max(u * top // math.gcd(u, top) for u in units)
    inf = 10**9
    fewest = [inf] * (limit + 1)  # fewest[s]: fewest cards with sum exactly s
    fewest[0] = 0
    for s in range(1, limit + 1):
        for u in units:
            if u <= s and fewest[s - u] + 1 < fewest[s]:
                fewest[s] = fewest[s - u] + 1
    bounds = {}
    for u in units:
        if u == top:
            continue
        k = 2
        while fewest[k * u] >= k:
            k += 1
        bounds[u] = k - 1
    return bounds


def solve_dp(units: list[int], budget: int) -> dict[int, int]:
    """
    Exact fallback with the same rule as the ILP: the largest reachable sum <= budget,
    then the fewest cards for it. Unbounded coin change, O(budget · len(units)).
    Returns {unit: count} with count >= 1 (empty if nothing fits).
    """
    inf = 10**9
    fewest = [inf] * (budget + 1)
    last = [0] * (budget + 1)  # the unit added last on a fewest-cards path to s
    fewest[0] = 0
    for s in range(1, budget + 1):
        for u in units:
            if u <= s and fewest[s - u] + 1 < fewest[s]:
                fewest[s] = fewest[s - u] + 1
                last[s] = u
    s = max(x for x in range(budget + 1) if fewest[x] < inf)
    counts: dict[int, int] = {}
    while s > 0:
        counts[last[s]] = counts.get(last[s], 0) + 1
        s -= last[s]
    return counts


class CardSolver:
    def __init__(self, time_limit: float = 5):
        # CBC stops after time_limit seconds; an unproven answer goes to the DP fallback
        self.time_limit = time_limit

    def solve(self, cards: list[int], amount: int) -> dict:
        """
        Find the best mix of cards for a whole-shekel budget.

        cards:  the store's card values (positive ints, any order)
        amount: B, whole shekels available (the caller floors the real amount)

        Returns:
          {"status": "below_minimum", "cards": {}, "used": 0, "numCards": 0, "method": "none"}
          {"status": "ok", "cards": {value: count, ...}, "used": int, "numCards": int, "method": "ilp" | "dp"}
        `cards` holds only values with count >= 1. `method` says which path solved it.
        Never raises for valid input: if CBC fails, times out or can't prove optimality,
        the exact DP answers instead.
        """
        values = sorted(set(cards))
        if not values or any(not isinstance(c, int) or isinstance(c, bool) or c <= 0 for c in values):
            raise ValueError("cards must be a non-empty list of positive integers")
        if not isinstance(amount, int) or isinstance(amount, bool) or amount < 0:
            raise ValueError("amount must be a non-negative integer")

        min_card = values[0]
        if amount < min_card:
            return {"status": "below_minimum", "cards": {}, "used": 0, "numCards": 0, "method": "none"}

        # Exact presolve: every mix is a multiple of g = gcd(cards), so solve in
        # units of g with budget floor(B/g). Same feasible mixes, but the LP bound
        # becomes tight. Without it CBC can take over a minute to prove that, e.g.,
        # 9991..9999 are unreachable with יאמי's cards (all multiples of 10).
        g = math.gcd(*values)
        units = {c: c // g for c in values}
        budget = amount // g

        method = "ilp"
        try:
            by_unit = self._solve_ilp(values, units, budget, amount // min_card + 1)
        except Exception:  # CBC missing, crashed, unreadable output...
            log.exception("CBC failed; using the DP fallback")
            by_unit = None
        if by_unit is None:
            method = "dp"
            by_unit = solve_dp(list(units.values()), budget)

        value_of = {u: c for c, u in units.items()}
        result = {value_of[u]: k for u, k in by_unit.items() if k > 0}
        total = sum(c * k for c, k in result.items())
        if total > amount:  # never happens; a wrong answer must not reach the user
            raise RuntimeError("solver returned a mix over budget")

        return {
            "status": "ok",
            "cards": dict(sorted(result.items())),
            "used": total,
            "numCards": sum(result.values()),
            "method": method,
        }

    def _solve_ilp(self, values: list[int], units: dict[int, int], budget: int, big_m: int) -> dict[int, int] | None:
        """The ILP in units of g. Returns {unit: count}, or None if optimality isn't proven."""
        # Exact dominance bounds (see dominance_bounds): cap n_c where k copies of c
        # can always be swapped for fewer cards. No optimal mix is cut off, and CBC
        # no longer needs ~1.4 s to prove the fewest-cards part (e.g. ויקטורי 2089).
        upper = dominance_bounds(tuple(units[c] for c in values))

        # A new problem per call: nothing is shared between requests or threads.
        # PuLP gives each solve its own uuid4-named temp files.
        prob = pulp.LpProblem("Cibus_Card_Mix", pulp.LpMaximize)

        # n[c]: how many cards of value c to buy (the largest card stays unbounded)
        n = {c: pulp.LpVariable(f"n_{c}", lowBound=0, upBound=upper.get(units[c]), cat=pulp.LpInteger)
             for c in values}
        used_units = pulp.lpSum(units[c] * n[c] for c in values)
        num_cards = pulp.lpSum(n.values())

        # Any feasible mix has at most floor(B/min) cards, so (1/M)·Σn < 1 with
        # M = floor(B/min) + 1: one extra unit used always beats fewer cards.
        # Objective: maximize used money, minus (1/M) per card as the tie-breaker
        prob += used_units - (1.0 / big_m) * num_cards
        # Budget: never spend more than the whole shekels available
        prob += used_units <= budget

        prob.solve(pulp.PULP_CBC_CMD(msg=0, timeLimit=self.time_limit))
        # On a time-limit stop with a feasible mix, PuLP still reports status "Optimal"
        # but sol_status IntegerFeasible, so both must say optimal.
        if prob.status != pulp.LpStatusOptimal or prob.sol_status != pulp.LpSolutionOptimal:
            log.warning("CBC did not prove optimality (status=%s, sol_status=%s); using the DP fallback",
                        pulp.LpStatus.get(prob.status), prob.sol_status)
            return None

        by_unit = {units[c]: int(round(pulp.value(n[c]) or 0)) for c in values}
        if sum(u * k for u, k in by_unit.items()) > budget:  # rounding of CBC's floats
            log.warning("CBC returned a mix over budget; using the DP fallback")
            return None
        return by_unit
