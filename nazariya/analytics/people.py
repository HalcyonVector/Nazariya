"""Who is in the news: the people, parties and states stories name, and how that changes week to week.

An event names X if any outlet's headline on it names X (people and parties), or if its articles name
X anywhere in the text (states). Counts are of events three or more outlets covered, so a single
outlet's local story does not move them.

  in_the_news  for each of the TOP most-named: stories per day, this week against last week, the outlets
               giving it the largest and smallest share of their stories, names it appears with, and its
               biggest stories (written to site/data/entities/<qid>.json by pages.entity_files)
  rising, fading   names with at least MIN_WEEK stories in either week, ranked by the change
"""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from datetime import timedelta

from .data import Facts

MIN_OUTLETS = 3
TOP = 80
MIN_WEEK = 6


def event_names(f: Facts) -> dict[int, set[str]]:
    out = {}
    for eid, e in f.events.items():
        if e["n_news_outlets"] < MIN_OUTLETS:
            continue
        names = set(e.get("states") or [])
        for c in f.cov[eid].values():
            names.update(c.get("names") or [])
        if names:
            out[eid] = names
    return out


def in_the_news(f: Facts) -> dict:
    names = event_names(f)
    if len(names) < 100:
        return {"ready": False, "reason": f"{len(names)} stories naming someone so far"}
    count = Counter(q for ns in names.values() for q in ns)
    week = f.now - timedelta(days=7)
    prev = f.now - timedelta(days=14)
    this_w, last_w = Counter(), Counter()
    total_this = total_last = 0
    for eid, ns in names.items():
        t = f.events[eid]["first_seen"]
        if t >= week:
            total_this += 1
        elif t >= prev:
            total_last += 1
        for q in ns:
            if t >= week:
                this_w[q] += 1
            elif t >= prev:
                last_w[q] += 1
    if not total_this or not total_last:
        return {"ready": False, "reason": "Needs two full weeks of stories"}
    moves = []
    for q in set(this_w) | set(last_w):
        a, b = this_w[q], last_w[q]
        if max(a, b) >= MIN_WEEK and q in f.entity_meta:
            # change in its SHARE of each week's stories (so a quiet week does not make everyone fade),
            # on a log scale with a +1 cushion so 0 -> 6 and 60 -> 120 are comparable
            change = math.log(((a + 1) / total_this) / ((b + 1) / total_last))
            moves.append(
                {
                    "qid": q,
                    "name": f.entity_meta[q]["name"],
                    "type": f.entity_meta[q]["type"],
                    "this_week": a,
                    "last_week": b,
                    "share_this": round(a / total_this, 4),
                    "share_last": round(b / total_last, 4),
                    "change": round(change, 3),
                }
            )
    moves.sort(key=lambda m: -m["change"])
    top = [
        {
            "qid": q,
            "name": f.entity_meta[q]["name"],
            "type": f.entity_meta[q]["type"],
            "stories": n,
            "this_week": this_w[q],
            "last_week": last_w[q],
        }
        for q, n in count.most_common(TOP)
        if q in f.entity_meta
    ]
    return {
        "ready": True,
        "stories": len(names),
        "top": top,
        "week_stories": [total_last, total_this],
        "rising": [m for m in moves if m["change"] > 0][:10],
        "fading": [m for m in reversed(moves) if m["change"] < 0][:10],
    }


def entity_file(f: Facts, qid: str, names: dict[int, set[str]]) -> dict:
    meta = f.entity_meta[qid]
    evs = [eid for eid, ns in names.items() if qid in ns]
    days = defaultdict(int)
    for eid in evs:
        days[f.events[eid]["first_seen"].date().isoformat()] += 1
    start = (f.now - timedelta(days=27)).date()
    series = [
        {
            "day": (start + timedelta(days=i)).isoformat(),
            "stories": days.get((start + timedelta(days=i)).isoformat(), 0),
        }
        for i in range(28)
    ]
    # outlets: share of each outlet's stories (3+ outlets) that name this one, against all outlets
    covered, naming = Counter(), Counter()
    for eid in names:
        for o in f.cov[eid]:
            covered[o] += 1
    for eid in evs:
        for o in f.cov[eid]:
            naming[o] += 1
    base = sum(naming.values()) / max(1, sum(covered.values()))
    outs = [
        {
            "id": o,
            "name": f.outlets[o].name,
            "group": f.outlets[o].group,
            "stories": naming[o],
            "share": round(naming[o] / covered[o], 4),
            "ratio": round((naming[o] / covered[o]) / base, 3) if base else None,
        }
        for o in covered
        if covered[o] >= 30
    ]
    outs.sort(key=lambda r: -(r["ratio"] or 0))
    co = Counter(q for eid in evs for q in names[eid] if q != qid)
    top_stories = sorted(evs, key=lambda eid: -f.events[eid]["n_news_outlets"])[:12]
    return {
        "qid": qid,
        **meta,
        "stories": len(evs),
        "series": series,
        "most": outs[:8],
        "least": list(reversed(outs))[:8],
        "with": [
            {"qid": q, "name": f.entity_meta.get(q, {}).get("name", q), "stories": n} for q, n in co.most_common(10)
        ],
        "top_stories": [
            {
                "id": eid,
                "title": f.events[eid]["title"],
                "n_outlets": f.events[eid]["n_news_outlets"],
                "first_seen": f.events[eid]["first_seen"].isoformat(),
            }
            for eid in top_stories
        ],
    }
