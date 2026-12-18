"""Deterministic household companion. No HA or model dependencies."""
from datetime import datetime
from math import isfinite

DEFAULT_PLAN = {"start": "22:30", "end": "06:00", "temperature": ""}
NEEDS = ("energy", "comfort", "affection", "interest")


def newborn(now):
    return dict(born=now, updated=now, energy=78, comfort=80, affection=50,
                interest=65, last_pet=0, plan=DEFAULT_PLAN.copy())


def sleeping(plan, local):
    start, end = plan["start"], plan["end"]
    clock = local.strftime("%H:%M")
    return start <= clock < end if start <= end else clock >= start or clock < end


def comfort_target(degrees):
    if degrees is None or not isfinite(degrees):
        return 80
    return max(25, 95 - max(0, abs(degrees - 21) - 2) * 9)


def advance(state, now, zone, degrees=None):
    """Integrate elapsed time in UTC, checking the local sleep window each step."""
    cursor = max(state["updated"], now - 7 * 86400)
    while cursor < now:
        seconds = min(300, now - cursor)
        hours = seconds / 3600
        local = datetime.fromtimestamp(cursor + seconds / 2, zone)
        asleep = sleeping(state["plan"], local)
        state["energy"] = min(100, max(10, state["energy"] + (12 if asleep else -5) * hours))
        # Never backfill historical climate from a single current sample.
        target = comfort_target(degrees if now - cursor <= 300 else None)
        state["comfort"] += (target - state["comfort"]) * (1 - 0.25 ** hours)
        state["affection"] = max(50, state["affection"] - hours / 4)
        state["interest"] = min(100, max(15, state["interest"] + (10 if asleep else -6) * hours))
        if not asleep and state["interest"] <= 20:
            state["interest"] += 35
            state["played"] = cursor + seconds
        cursor += seconds
    state["updated"] = now


def pet(state, now):
    if state["last_pet"] and now - state["last_pet"] < 15:
        return
    state["last_pet"] = now
    for key, gain in (("affection", 4), ("interest", 8)):
        state[key] = min(100, state[key] + gain)


def life_context(state, local):
    """Allowlisted context for UI and future language providers. No entity IDs."""
    now = local.timestamp()
    values = {key: round(state[key]) for key in NEEDS}
    joy = round(sum(values.values()) / len(values))
    if sleeping(state["plan"], local):
        mood, activity = "Geborgen", "traeumen"
    elif state["last_pet"] and now - state["last_pet"] < 90:
        mood, activity = "Glücklich", "kuscheln"
    elif values["comfort"] < 50:
        mood, activity = "Unbehaglich", "ruhen"
    elif values["energy"] < 30:
        mood, activity = "Müde", "ruhen"
    elif now - state.get("played", 0) < 1200:
        mood, activity = "Verspielt", "tanzen"
    elif values["interest"] < 35:
        mood, activity = "Neugierig", "pfeifen"
    else:
        mood = "Fröhlich" if joy >= 75 else "Entspannt"
        activity = ("pfeifen", "kraftsport", "ruhen", "tanzen")[int(now // 1800) % 4]
    return dict(**values, joy=joy, mood=mood, activity=activity,
                days=max(1, int((now - state["born"]) // 86400) + 1))
