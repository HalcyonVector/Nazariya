"""Thresholds and small helpers shared by the newsroom analyses."""

from __future__ import annotations

import math
from collections import Counter

import numpy as np

from .data import Facts

MIN_EVENT_OUTLETS = 3  # events shared by fewer outlets say little about similarity
MIN_PAIR_EVENTS = 15  # pairs of outlets with fewer shared events get no lead-lag cell
BOOTSTRAP = 40
RNG = np.random.default_rng(7)


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 1.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def _undated_outlets(f: Facts) -> set[str]:
    """Outlets whose feeds give dates without times (most stamps exactly at midnight) cannot be timed."""
    midnight, n = Counter(), Counter()
    for c in (c for ev in f.cov.values() for c in ev.values()):
        if c["first_own_at"] is not None:
            n[c["outlet_id"]] += 1
            t = c["first_own_at"]
            midnight[c["outlet_id"]] += (t.hour, t.minute, t.second) in (
                (0, 0, 0),
                (18, 30, 0),
            )  # 00:00 IST = 18:30 UTC
    return {o for o in n if n[o] >= 20 and midnight[o] / n[o] > 0.5}
