"""One local recorder query for the evening diary. No raw samples in storage."""
import json
from pathlib import Path
from math import isfinite

METERS = {"power": "kWh", "heat": "kWh", "water": "L"}
RANGES = {"co2": ("ppm", 250, 50000), "noise": ("dB", 0, 150),
          "inside": ("°C", -30, 60), "outside": ("°C", -70, 65)}


def read_sources(filename, extra_domains=None):
    extra_domains = extra_domains or {}
    path = Path(filename)
    if not path.is_file():
        return {}
    with path.open(encoding="utf-8") as file:
        config = json.load(file)
    result = {}
    for key, ids in config.items():
        if key not in (*RANGES, *METERS, "doors", "peak_w", *extra_domains) or not isinstance(ids, list):
            continue
        domains = ("binary_sensor.",) if key == "doors" else ("weather.",) if key == "outside" else ("sensor.",)
        if key in extra_domains:
            domains = (extra_domains[key] + ".",)
        result[key] = list(dict.fromkeys(i for i in ids if isinstance(i, str) and i.startswith(domains)))
    return result


def meter_totals(sources, read):
    """Use current daily registers, never the previous day's value carried over at midnight."""
    result = {}
    for key, unit in METERS.items():
        ids = sources.get(key)
        if not ids:
            continue
        row = read(ids[0])
        if not row or row.attributes.get("unit_of_measurement") != unit:
            continue
        try:
            value = float(row.state)
        except (ValueError, TypeError):
            continue
        if isfinite(value) and value >= 0:
            result[key] = round(value, 2)
    return result


def summarize(sources, history):
    result = {}
    for key, ids in sources.items():
        if key not in RANGES:
            continue
        unit, low, high = RANGES[key]
        for entity in ids:
            weather = entity.startswith("weather.")
            for row in history.get(entity, ()):
                if row.state in ("unavailable", "unknown"):
                    continue
                attrs = row.attributes
                if attrs.get("temperature_unit" if weather else "unit_of_measurement") != unit:
                    continue
                try:
                    value = float(attrs.get("temperature") if weather else row.state)
                except (TypeError, ValueError):
                    continue
                if not isfinite(value) or not low <= value <= high:
                    continue
                pair = result.setdefault(key, [value, value])
                pair[0] = min(pair[0], value)
                pair[1] = max(pair[1], value)
    totals = {key: [round(v, 1) for v in pair] for key, pair in result.items()}
    for entity in sources.get("peak_w", []):
        for row in history.get(entity, ()):
            unit = row.attributes.get("unit_of_measurement")
            if unit not in ("W", "kW"):
                continue
            try:
                watts = float(row.state) * (1000 if unit == "kW" else 1)
            except (TypeError, ValueError):
                continue
            if isfinite(watts) and watts >= 0:
                totals["peak_w"] = max(totals.get("peak_w", 0), watts)
    for entity in set(sources.get("doors", [])):
        previous = None
        for row in history.get(entity, ()):
            if row.state in ("off", "on"):
                totals.setdefault("doors", 0)
                if previous == "off" and row.state == "on":
                    totals["doors"] += 1
            previous = row.state
    return totals


def playback_and_lights(sources, history, start, end):
    """Union overlapping playback intervals. Discard titles and per-device data."""
    music = []
    festive_players = set()
    long_light = False
    for group in ("speaker", "child_light"):
        for entity in sources.get(group, ()):
            rows = history.get(entity, ())
            seconds = 0
            for i, row in enumerate(rows):
                left = max(start, row.last_updated)
                right = min(end, rows[i+1].last_updated) if i+1 < len(rows) else end
                if right <= left:
                    continue
                if group == "child_light":
                    if row.state == "on":
                        seconds += (right-left).total_seconds()
                    continue
                attrs = row.attributes
                if (row.state != "playing" or attrs.get("media_content_type") != "music"
                        or attrs.get("source") == "TV"):
                    continue
                music.append((left, right))
                title = str(attrs.get("media_title") or "").casefold()
                if any(word in title for word in ("christmas", "weihnacht", "jingle bell", "stille nacht")):
                    festive_players.add(entity)
            long_light |= seconds >= 4 * 3600
    elapsed = 0
    until = start
    for left, right in sorted(music):
        if right > until:
            elapsed += (right - max(left, until)).total_seconds()
            until = right
    return dict(music_minutes=int(elapsed // 60), festive_music=bool(festive_players),
                festive_multi=len(festive_players) >= 2, long_light=long_light)


async def collect(hass, sources, now, extra=None):
    from homeassistant.components.recorder import get_instance
    from homeassistant.components.recorder.history import get_significant_states
    from homeassistant.util import dt as dt_util

    totals = meter_totals(sources, hass.states.get)
    sources = {**sources, **(extra or {})}
    ids = list({entity for key, group in sources.items() if key not in METERS for entity in group})
    if not ids or "recorder" not in hass.config.components:
        return totals
    start = dt_util.as_utc(dt_util.start_of_local_day(now))
    end = dt_util.as_utc(now)

    def query():
        rows = get_significant_states(hass, start, end, entity_ids=ids,
                                      significant_changes_only=False)
        result = summarize(sources, rows)
        if extra:
            result.update(playback_and_lights(extra, rows, start, end))
        return result

    return {**totals, **await get_instance(hass).async_add_executor_job(query)}


def unusual_usage(stats, days, today):
    """Compare like-for-like evening snapshots, never send a daily series."""
    from datetime import timedelta
    from statistics import median
    previous = [days.get((today - timedelta(days=i)).isoformat(), {}) for i in range(1, 8)]
    for key in ("water", "heat", "power", "doors"):
        values = [d["stats"][key] for d in previous
                  if key in d.get("stats", {}) and d.get("stats_until", "").startswith("21:")]
        if len(values) == 7 and median(values) > 0 and stats.get(key, 0) >= 2 * median(values):
            return key
    return None
