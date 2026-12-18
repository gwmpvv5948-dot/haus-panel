"""One persisted companion per panel, independent of connected clients."""
from datetime import timedelta

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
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


@websocket_api.websocket_command({
    vol.Required("type"): "haus_panel/life",
    vol.Optional("pet"): bool,
    vol.Optional("plan"): {
        vol.Required("start"): CLOCK, vol.Required("end"): CLOCK,
        vol.Required("temperature"): vol.Match(r"^(?:sensor\.[a-z0-9_]+)?$"),
    },
})
@callback
def life_command(hass, connection, msg):
    runtime = hass.data[DOMAIN].get("life")
    admin = connection.user.is_admin
    if not runtime or (not admin and (runtime["private"] or "plan" in msg)):
        connection.send_error(msg["id"], "unauthorized", "Hüttchen nicht verfügbar")
        return
    state = runtime["state"]
    now = dt_util.now()
    if "plan" in msg or msg.get("pet"):
        runtime["tick"](now)
        if "plan" in msg:
            state["plan"] = msg["plan"]
        if msg.get("pet"):
            pet(state, now.timestamp())
    result = life_context(state, now)
    if admin:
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

    @callback
    def tick(_):
        now = dt_util.now()
        advance(state, now.timestamp(), now.tzinfo, temperature(hass, state["plan"]["temperature"]))
        data["life_store"].async_delay_save(lambda: state, 2)

    tick(None)
    data["life"] = dict(state=state, tick=tick, private=options["require_admin"])
    entry.async_on_unload(async_track_time_interval(hass, tick, timedelta(minutes=5)))
    entry.async_on_unload(lambda: data.pop("life", None))
    options["life_store"] = True
