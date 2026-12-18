"""Store end times of sleep timers acknowledged by Sonos."""
from time import time

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN


@websocket_api.websocket_command({
    vol.Required("type"): "haus_panel/sleep",
    vol.Optional("entity_id"): vol.Match(r"^media_player\.[a-z0-9_]+$"),
    vol.Optional("minutes"): vol.All(int, vol.Range(min=0, max=1440)),
})
@callback
def sleep_times(hass, connection, msg):
    """Only share timers with users who can read the speaker."""
    allowed = connection.user.permissions.check_entity
    now = int(time() * 1000)
    data = hass.data[DOMAIN]
    timers = data["sleep_times"]
    key = msg.get("entity_id")
    if key:
        if not allowed(key, "control") or not hass.states.get(key):
            connection.send_error(msg["id"], "unauthorized", "Cannot control speaker")
            return
        if minutes := msg.get("minutes"):
            timers[key] = now + minutes * 60000
        else:
            timers.pop(key, None)
        data["sleep_store"].async_delay_save(lambda: timers, 1)
    connection.send_result(msg["id"], {
        k: v for k, v in timers.items() if v > now and allowed(k, "read")
    })


async def setup_sleep(hass):
    """Register once across panel reloads."""
    data = hass.data[DOMAIN]
    if "sleep_store" not in data:
        store = Store(hass, 1, DOMAIN + ".sleep")
        data["sleep_times"] = await store.async_load() or {}
        data["sleep_store"] = store
        websocket_api.async_register_command(hass, sleep_times)
