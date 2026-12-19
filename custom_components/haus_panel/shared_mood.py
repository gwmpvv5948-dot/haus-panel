"""One household mood. Personal notes stay separate from the AI diary input."""
from datetime import timedelta
from math import floor

def display_name(name):
    parts = (name or "").split()
    if not parts or "@" in parts[0] or len(parts[0]) > 18:
        return "Jemand"
    return parts[0] if all(c.isalpha() or c in "-’'" for c in parts[0]) else "Jemand"


def household(state, now, joy, weather, music, ppm, action=None, name=None):
    data = state.setdefault("temper", {})
    ts = now.timestamp()
    today = now.date().isoformat()
    if data.get("day") != today:
        data.update(day=today, visits=0)
        cutoff = (now.date()-timedelta(days=59)).isoformat()
        data["people"] = {k:v for k,v in data.get("people", {}).items() if k >= cutoff}
    if action == "visit" and ts-data.get("last_visit", 0) >= 1800:
        data.update(last_visit=ts, visits=min(3, data["visits"]+1))
    weekday = now.weekday()
    alarms = state["journal"].get("active_cards", {}).get("ha", {})
    factors = {
        "Bedürfnisse": max(-2, min(2, floor((joy-60)/20+.5))),
        "Besuche": max(0, data["visits"]-1),
        "Luft": 0 if ppm is None else 1 if ppm <= 800 else -2 if ppm >= 2500 else -1 if ppm > 1000 else 0,
        "Musik": int(bool(music)),
        "Wetter": 1 if weather in ("sunny", "partlycloudy") else
                  -1 if weather in ("rainy", "pouring", "lightning-rainy", "snowy-rainy") else 0,
        "Alarme": -min(3, sum(bool(v) for v in alarms.values())),
        "Montag": -int(weekday == 0), "Freitag": int(weekday == 4), "Wochenende": int(weekday >= 5),
    }
    raw = 6+sum(factors.values())
    base = max(1, min(10, raw))
    factors["Begrenzung"] = base-raw
    at = data.get("at", ts)
    steps = max(0, int((ts-at)//1800))
    delta = data.get("delta", 0)
    delta = (1 if delta >= 0 else -1)*max(0, abs(delta)-steps)
    score = max(1, min(10, base+delta))
    refused = action == "pet" and data.get("upset", 0) > ts and not data.get("refused")
    if refused:
        data["refused"] = True
    changes = {"pet": 1, "press": -1, "push": -2, "nudge": -1}
    if action in changes and not refused:
        score = max(1, min(10, score+changes[action]))
        at, steps = ts, 0
        kind = "push" if action == "nudge" else action
        if kind == "push":
            data.update(upset=ts+30, refused=False)
        elif kind == "pet":
            data["upset"] = 0
        who = display_name(name)
        people = data["people"].setdefault(today, {})
        counts = people.setdefault(who, {})
        counts[kind] = counts.get(kind, 0)+1
        data["recent"] = dict(name=who, action=kind, at=ts)
    data.update(delta=score-base, at=at+steps*1800)
    factors["Berührungen"] = score-base
    recent = data.get("recent")
    return dict(score=score, factors=factors, refused=refused,
                angry_ms=max(0, round((data.get("upset", 0)-ts)*1000)),
                recent=recent if recent and ts-recent["at"] < 300 else None)
