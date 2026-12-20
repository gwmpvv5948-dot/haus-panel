"""One persisted companion per panel, independent of connected clients."""
import asyncio
import logging
from datetime import timedelta

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.exceptions import Unauthorized, HomeAssistantError
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.event import async_call_later, async_track_time_change, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .shared_mood import household
from .day_stats import collect, read_sources, unusual_usage
from .diary_topics import DOMAINS, sample
from .diary_writer import adopt_entry, compose, prepare_themes, previous_punchlines, rewrite_entry, due, evening_note, with_highlight
from .journal import alarm_cards, attention, memories, character, diary, observe, record_pet
from .life import advance, life_context, newborn, pet

CLOCK = vol.Match(r"^(?:[01]\d|2[0-3]):[0-5]\d$")


def temperature(hass, entity):
    reading = hass.states.get(entity) if entity else None
    if not reading:
        return None
    try:
        value = float(reading.state)
    except (ValueError, TypeError):
        return None
    unit = reading.attributes.get("unit_of_measurement")
    if unit == "°F":
        return (value - 32) / 1.8
    return value if unit == "°C" else None


def daily_energy(hass, entity):
    reading = hass.states.get(entity) if entity else None
    if not reading:
        return None
    try:
        value = float(reading.state)
    except (ValueError, TypeError):
        return None
    unit = reading.attributes.get("unit_of_measurement")
    if unit == "Wh":
        return value / 1000
    return value if unit == "kWh" else None


@websocket_api.websocket_command({
    vol.Required("type"): "haus_panel/life",
    vol.Optional("interaction"): vol.In(["visit", "pet", "push", "nudge", "press"]),
    vol.Optional("pet"): bool,
    vol.Optional("shove"): bool,
    vol.Optional("cards"): vol.All({vol.Match(r"^[0-9a-f]{1,8}$"): bool}, vol.Length(max=256)),
    vol.Optional("journal"): bool,
    vol.Optional("sources"): {
        vol.Required("weather"): vol.Match(r"^(?:weather\.[a-z0-9_]+)?$"),
        vol.Required("solar"): vol.Match(r"^(?:sensor\.[a-z0-9_]+)?$"),
        vol.Required("music"): vol.Match(r"^(?:media_player\.[a-z0-9_]+)?$"),
    },
    vol.Optional("plan"): {
        vol.Required("start"): CLOCK, vol.Required("end"): CLOCK,
        vol.Required("temperature"): vol.Match(r"^(?:sensor\.[a-z0-9_]+)?$"),
    },
})
@callback
def life_command(hass, connection, msg):
    runtime = hass.data[DOMAIN].get("life")
    admin = connection.user.is_admin
    if not runtime or (not admin and (runtime["private"] or "plan" in msg or "sources" in msg)):
        connection.send_error(msg["id"], "unauthorized", "Hüttchen nicht verfügbar")
        return
    state = runtime["state"]
    now = dt_util.now()
    if "cards" in msg:
        if attention(state["journal"], now.date(), "app", msg["cards"]):
            hass.data[DOMAIN]["life_store"].async_delay_save(lambda: state, 2)
        connection.send_result(msg["id"], True)
        return
    if "sources" in msg:
        before = state.get("sources", {})
        log = state["journal"]
        if before.get("solar") != msg["sources"]["solar"]:
            log.pop("best", None)
            log.pop("best_date", None)
        if before.get("weather") != msg["sources"]["weather"]:
            log.pop("weather", None)
        if not any(before.values()) and any(msg["sources"].values()):
            # First setup can sample the new sources immediately.
            log.pop("source_slot", None)
        state["sources"] = msg["sources"]
    action = msg.get("interaction") or ("push" if msg.get("shove") else None) or ("pet" if msg.get("pet") else None)
    if "plan" in msg or "sources" in msg or action:
        runtime["tick"](now)
        if "plan" in msg:
            state["plan"] = msg["plan"]
    result = life_context(state, now)
    before = state.get("temper", {}).get("last_visit")
    mood = runtime["mood"](now, result["joy"], action, connection.user.name)
    if action in ("push", "nudge"):
        day = state["journal"]["days"][now.date().isoformat()]
        day["shoves"] = day.get("shoves", 0) + 1
    if action == "pet" and not mood["refused"]:
        previous = state["last_pet"]
        pet(state, now.timestamp())
        if previous != state["last_pet"]:
            record_pet(state, now)
        result = life_context(state, now)
        # Rebase after the needs boost without adding a second visible point.
        updated = runtime["mood"](now, result["joy"])
        state["temper"]["delta"] += mood["score"]-updated["score"]
        mood = runtime["mood"](now, result["joy"])
    if action and (action != "visit" or before != state["temper"].get("last_visit")):
        hass.bus.async_fire("haus_panel_mood_changed")
    result["shared"] = mood
    result["story_support"] = True
    result["attention_support"] = True
    sources = state.get("sources", {})
    if admin or all(connection.user.permissions.check_entity(k, "read") for k in sources.values() if k):
        result["memory"] = memories(state["journal"], now.date())
        result["traits"] = character(state["journal"], now.date())
        if msg.get("journal"):
            result["diary"] = diary(state["journal"], now, admin=admin)
    if admin:
        result["sources"] = sources
        result["plan"] = state["plan"]
    connection.send_result(msg["id"], result)


async def setup_life(hass, entry, options):
    data = hass.data[DOMAIN]
    if "life_store" not in data:
        store = Store(hass, 1, DOMAIN + ".huettchen")
        data["life_state"] = await store.async_load() or newborn(dt_util.now().timestamp())
        data["life_store"] = store
        websocket_api.async_register_command(hass, life_command)
    state = data["life_state"]
    try:
        stats_sources = await hass.async_add_executor_job(
            read_sources, hass.config.path("haus_panel_diary.json"), DOMAINS)
    except (OSError, ValueError, AttributeError):
        logging.getLogger(__name__).warning("Tagebuch: Messquellen nicht lesbar")
        stats_sources = {}

    topics = {key: stats_sources.pop(key, []) for key in DOMAINS}

    topics["co2"] = stats_sources.get("co2", [])
    co2_peaks = {}

    @callback
    def tick(_):
        now = dt_util.now()
        advance(state, now.timestamp(), now.tzinfo, temperature(hass, state["plan"]["temperature"]))
        sources = state.get("sources", {})
        weather_id = sources.get("weather") or next(iter(stats_sources.get("outside", [])), None)
        weather = hass.states.get(weather_id) if weather_id else None
        speakers = [sources["music"]] if sources.get("music") else topics["speaker"]
        music = any((p := hass.states.get(entity)) and p.state == "playing"
                    and p.attributes.get("media_content_type") not in ("tvshow", "movie", "video", "channel")
                    and p.attributes.get("source") != "TV" for entity in speakers)
        solar = sources.get("solar") or next(iter(topics["pv_day"]), None)
        observe(state, now, life_context(state, now)["activity"],
                weather.state if weather else None, music, daily_energy(hass, solar))
        sample(state["journal"], now, topics, hass.states.get, weather, co2_peaks)
        data["life_store"].async_delay_save(lambda: state, 2)

    def mood(now, joy, action=None, name=None):
        sources = state.get("sources", {})
        weather = sources.get("weather") or next(iter(hass.states.async_entity_ids("weather")), None)
        weather = hass.states.get(weather) if weather else None
        player = sources.get("music")
        players = [player] if player else hass.states.async_entity_ids("media_player")
        music = any((p := hass.states.get(key)) is not None and p.state == "playing"
                    and p.attributes.get("media_content_type") not in ("tvshow","movie","video","channel")
                    and p.attributes.get("source") != "TV" for key in players)
        readings = []
        for key in stats_sources.get("co2", []):
            sensor = hass.states.get(key)
            if sensor and sensor.attributes.get("unit_of_measurement") == "ppm":
                try:
                    value = float(sensor.state)
                    if 250 <= value <= 50000:
                        readings.append(value)
                except (TypeError, ValueError):
                    pass
        return household(state, now, joy, weather.state if weather else None, music,
                         max(readings, default=None), action, name)

    @callback
    def track_alarms(_):
        level = options.get("ops_level") or "sensor.alarmstufe"
        yellow = set(options.get("ops_yellow") or [
            k for k in hass.states.async_entity_ids("alert") if k.endswith("_gelb")])
        panel = options.get("alarm") or next(iter(hass.states.async_entity_ids("alarm_control_panel")), None)
        keys = yellow | {level}
        if panel:
            keys.add(panel)

        @callback
        def changed(event):
            log = state["journal"]
            previous = log.get("active_cards", {}).get("ha", {})
            values = {k: v.state if (v := hass.states.get(k)) else None for k in keys}
            cards = alarm_cards(values, level, yellow, panel, previous)
            if attention(log, dt_util.now().date(), "ha", cards):
                data["life_store"].async_delay_save(lambda: state, 2)

        entry.async_on_unload(async_track_state_change_event(hass, list(keys), changed))
        changed(None)

    def history_sources():
        speaker = state.get("sources", {}).get("music")
        return {"speaker": [speaker] if speaker else topics["speaker"], "child_light": topics["child_light"]}

    def themes(log, now, day, rewrite=False):
        birthday = any((row := hass.states.get(key)) and row.state.strip().rstrip(".") == now.strftime("%d.%m")
                       for key in topics["birthday"])
        return prepare_themes(log, now.date(), day, birthday, rewrite)

    async def write_story(_, *, manual=False):
        now = dt_util.now()
        key = now.date().isoformat()
        log = state["journal"]
        day = log["days"].get(key, {})
        if not due(day, now, manual=manual) or data.get("story_busy") or not hass.is_running:
            return
        if not day.get("story") and not day.get("evening_note"):
            tick(now)
            day = log["days"][key]
            day.update(themes(log, now, day))
            day["evening_note"] = evening_note(day, now)
            data["life_store"].async_delay_save(lambda: state, 2)

        def available(entity):
            task = hass.states.get(entity)
            return task is not None and task.state != "unavailable"

        async def generate(payload):
            return await hass.services.async_call(
                "ai_task", "generate_data", payload, blocking=True, return_response=True)

        data["story_busy"] = True
        try:
            if stats_sources and "stats" not in day:
                try:
                    stats = await asyncio.wait_for(collect(hass, stats_sources, now, history_sources()), 15)
                    if stats:
                        day["stats"] = stats
                        unusual = unusual_usage(stats, log["days"], now.date())
                        if unusual:
                            day["unusual_usage"] = unusual
                        day.update(themes(log, now, day))
                        if day.get("evening_note"):
                            day["evening_note"] = with_highlight(day["evening_note"], day, now)
                        day["stats_until"] = now.strftime("%H:%M")
                        data["life_store"].async_delay_save(lambda: state, 2)
                except Exception as err:
                    logging.getLogger(__name__).warning("Tagebuch-Messwerte: %s", type(err).__name__)
            if not hass.services.has_service("ai_task", "generate_data"):
                return
            await compose(log["days"][key], life_context(state, now)["mood"],
                          character(log, now.date()), now, available,
                          lambda: data["life_store"].async_save(state), generate, manual=manual)
        except Exception as err:
            logging.getLogger(__name__).warning("Tagebuch: %s", type(err).__name__)
        finally:
            data["story_busy"] = False

    async def rewrite_today():
        now = dt_util.now()
        days = state["journal"]["days"]
        day = days.get(now.date().isoformat())
        if not day or not day.get("story") or data.get("story_busy") or not hass.is_running:
            raise HomeAssistantError("Kein ersetzbarer Eintrag oder Tagebuch beschäftigt")

        async def generate(payload):
            return await hass.services.async_call(
                "ai_task", "generate_data", payload, blocking=True, return_response=True)

        data["story_busy"] = True
        try:
            values = {}
            if stats_sources:
                stats = await asyncio.wait_for(collect(hass, stats_sources, now, history_sources()), 15)
                if not stats:
                    raise HomeAssistantError("Keine aktuellen Tageswerte verfügbar")
                values.update(stats=stats, stats_until=now.strftime("%H:%M"),
                              unusual_usage=unusual_usage(stats, days, now.date()))
            values.update(themes(state["journal"], now, {**day, **values}, rewrite=True))
            entries = await rewrite_entry({**day, **values}, life_context(state, now)["mood"],
                                       character(state["journal"], now.date()), now, generate)
            if not entries:
                raise HomeAssistantError("Neufassung ungültig, bisheriger Eintrag bleibt erhalten")
            values["past_punchlines"] = previous_punchlines(day)
            day.update(values, story=entries[0], alternatives=entries[1:],
                       provider="openai", rewritten_at=now.timestamp())
            await data["life_store"].async_save(state)
        finally:
            data["story_busy"] = False

    async def write_today(call):
        uid = call.context.user_id
        user = await hass.auth.async_get_user(uid) if uid else None
        if not user or not user.is_admin:
            raise Unauthorized()
        if "draft" in call.data:
            if call.data.get("rewrite") or data.get("story_busy"):
                raise HomeAssistantError("Der Eintrag kann gerade nicht übernommen werden.")
            now = dt_util.now()
            day = state["journal"]["days"].get(now.date().isoformat(), {})
            try:
                adopt_entry(day, call.data["draft"], now)
            except ValueError as err:
                raise HomeAssistantError(str(err)) from err
            await data["life_store"].async_save(state)
        elif call.data.get("rewrite"):
            await rewrite_today()
        else:
            await write_story(None, manual=True)

    hass.services.async_register(DOMAIN, "write_today", write_today, schema=vol.Schema({vol.Optional("rewrite"): bool, vol.Optional("draft"): str}))
    entry.async_on_unload(lambda: hass.services.async_remove(DOMAIN, "write_today"))
    tick(None)
    if hass.is_running:
        track_alarms(None)
    else:
        entry.async_on_unload(hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, track_alarms))
    entry.async_on_unload(async_track_time_change(hass, write_story, hour=21, minute=0, second=0))
    entry.async_on_unload(async_call_later(hass, 30, write_story))
    entry.async_on_unload(async_track_time_interval(hass, write_story, timedelta(minutes=5)))
    data["life"] = dict(state=state, tick=tick, mood=mood, private=options["require_admin"])
    entry.async_on_unload(async_track_time_interval(hass, tick, timedelta(minutes=5)))

    @callback
    def unload_life() -> None:
        # HA schedules any non-None return value as a coroutine.
        data.pop("life", None)

    entry.async_on_unload(unload_life)
    options["life_store"] = True
