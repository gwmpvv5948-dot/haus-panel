"""Small daily summaries, independent of the model and connected panels."""
from datetime import datetime, timedelta
from math import exp, isfinite

MILESTONES = (1, 7, 30, 50, 100, 200, 365, 500, 1000)
TRAITS = ("cuddly", "playful", "cozy", "curious", "musical", "sunny")


def _day(log, date):
    return log["days"].setdefault(date.isoformat(), {})


def observe(state, now, activity, weather=None, music=None, solar=None):
    """Sample once per five-minute slot, even when multiple clients send commands."""
    date = now.date()
    local_date = lambda ts: datetime.fromtimestamp(ts, now.tzinfo).date()
    born = local_date(state["born"])
    if "journal" not in state:
        log = state["journal"] = {"days": {}, "born": born.isoformat(), "since": date.isoformat()}
        # Existing installations have just one known interaction, no inferred history.
        if state.get("last_pet") and local_date(state["last_pet"]) == date:
            _day(log, date)["pets"] = 1
    log = state["journal"]
    day = _day(log, date)
    for key in list(log["days"]):
        age = (date - datetime.fromisoformat(key).date()).days
        if age >= 60:
            del log["days"][key]
    age = (date - born).days + 1
    if age in MILESTONES or (age > 1 and (date.month, date.day) == (born.month, born.day)):
        day["milestone"] = age
    if state.get("played", 0) > log.get("last_play", 0):
        log["last_play"] = state["played"]
        if 0 <= now.timestamp() - state["played"] <= 300:
            day["plays"] = day.get("plays", 0) + 1

    slot = int(now.timestamp() // 300)
    if log.get("slot") != slot:
        log["slot"] = slot
        day.setdefault("first", activity)
        if activity == "ruhen":
            day["rests"] = day.get("rests", 0) + 1
        if activity == "pfeifen":
            day["whistles"] = day.get("whistles", 0) + 1
    if log.get("source_slot") == slot:
        return
    log["source_slot"] = slot
    if music:
        day["music"] = day.get("music", 0) + 1
    if weather and weather not in ("unknown", "unavailable"):
        if weather in ("rainy", "pouring", "lightning-rainy"):
            day["rain"] = True
        if weather == "sunny":
            day["sun"] = True
        if log.get("weather") and weather != log["weather"]:
            day["changes"] = day.get("changes", 0) + 1
        log["weather"] = weather
    if solar is not None and isfinite(solar) and solar > 0:
        value = round(solar, 2)
        if value > day.get("solar", 0):
            day["solar"] = value
            if value > log.get("best", 0):
                if log.get("best_date") and log["best_date"] != date.isoformat():
                    day["record"] = True
                log.update(best=value, best_date=date.isoformat())


def record_pet(state, now):
    day = _day(state["journal"], now.date())
    day["pets"] = day.get("pets", 0) + 1


def character(log, today):
    """Cap each day's contribution. Recent days carry more weight."""
    totals = dict.fromkeys(TRAITS, 0)
    for key, day in log["days"].items():
        age = (today - datetime.fromisoformat(key).date()).days
        if not 0 <= age < 30:
            continue
        weight = (30 - age) / 30
        scores = (
            day.get("pets", 0) / 3,
            (day.get("plays", 0) + day.get("pets", 0) / 4) / 2,
            day.get("rests", 0) / 12,
            (day.get("changes", 0) + day.get("whistles", 0) / 6) / 5,
            day.get("music", 0) / 6,
            (bool(day.get("solar")) + bool(day.get("sun")) + bool(day.get("record"))) / 2,
        )
        for trait, score in zip(TRAITS, scores):
            totals[trait] += weight * min(1, score)
    return {k: round(100 * (1 - exp(-v / 5))) for k, v in totals.items()}


def diary(log, now, *, admin=False):
    """Only admins receive the supporting observations behind an entry."""
    days = []
    for key in sorted(log["days"], reverse=True):
        day = log["days"][key]
        if admin:
            days.append(dict(date=key, **{k: v for k, v in day.items()
                                        if k not in ("thoughts", "alternatives", "past_punchlines", "provider")}))
        elif story := day.get("story") or day.get("evening_note"):
            days.append(dict(date=key, story=story))
    return dict(born=log["born"], since=log["since"], today=now.date().isoformat(), days=days)


def memories(log, today):
    days = log["days"]
    facts = []
    for age in range(8):
        d = days.get((today - timedelta(days=age)).isoformat(), {})
        item = {k: d[k] for k in ("shoves", "pets", "stress", "music", "rain", "record", "plays") if d.get(k)}
        if item:
            facts.append(dict(age=age, **item))
    yesterday = days.get((today - timedelta(days=1)).isoformat(), {})
    return dict(date=today.isoformat(), facts=facts, thoughts=yesterday.get("thoughts", []))


def attention(log, date, group, current):
    """Count rising edges only. Active cards survive midnight and restarts."""
    active = log.setdefault("active_cards", {})
    previous = active.get(group, {})
    if current == previous:
        return False
    day = _day(log, date)
    for key, alarm in current.items():
        if key not in previous:
            day["notices"] = day.get("notices", 0) + 1
        if alarm and not previous.get(key):
            day["alarms"] = day.get("alarms", 0) + 1
    active[group] = current
    day["stress"] = day.get("notices", 0) >= 8 or day.get("alarms", 0) >= 3
    return True


def alarm_cards(states, level, yellow, panel, previous):
    cards = {}
    for key, value in states.items():
        if value in (None, "unknown", "unavailable"):
            if key in previous:
                cards[key] = True
        elif ((key == level and (value.lower() == "rot" or (not yellow and value.lower() == "gelb")))
              or (key in yellow and value in ("on", "off"))
              or (key == panel and value == "triggered")):
            cards[key] = True
    return cards
