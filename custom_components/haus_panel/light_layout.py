"""One shared presentation layer. Never modify HA entities or their areas."""
import asyncio

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.helpers.storage import Store

from .const import DOMAIN

ENTITY = vol.Match(r"^(?:light|switch)\.[a-z0-9_]+$")
ROOM = vol.All(str, vol.Length(min=1, max=255))
LAYOUT = {
    vol.Optional("hidden"): vol.All([ENTITY], vol.Length(max=1024)),
    vol.Optional("shown"): vol.All([ENTITY], vol.Length(max=1024)),
    vol.Optional("aliases"): vol.All({ENTITY: vol.All(str, vol.Length(max=48))}, vol.Length(max=1024)),
    vol.Optional("rooms"): vol.All({ENTITY: ROOM}, vol.Length(max=1024)),
    vol.Optional("devices"): vol.All([ENTITY], vol.Length(max=1024)),
    vol.Optional("order"): vol.All([ROOM], vol.Length(max=512)),
}


@websocket_api.websocket_command({
    vol.Required("type"): "haus_panel/light_layout",
    vol.Optional("layout"): LAYOUT,
    vol.Optional("revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.async_response
async def layout_command(hass, connection, msg):
    runtime = hass.data[DOMAIN].get("light_layout")
    admin = connection.user.is_admin
    if not runtime or (not admin and (runtime["private"] or "layout" in msg)):
        connection.send_error(msg["id"], "unauthorized", "Keine Berechtigung")
        return
    if "layout" in msg:
        async with runtime["lock"]:
            if msg.get("revision") != runtime["value"]["revision"]:
                connection.send_error(msg["id"], "conflict", "Auswahl wurde geändert")
                return
            value = {"revision": msg["revision"] + 1, "layout": msg["layout"]}
            await runtime["store"].async_save(value)
            runtime["value"] = value
            hass.bus.async_fire("haus_panel_light_layout_changed", {"revision": value["revision"]})
    value = runtime["value"]
    if not admin:
        allowed = connection.user.permissions.check_entity
        layout = {}
        for key, items in value["layout"].items():
            if key == "order":
                layout[key] = items
            elif isinstance(items, dict):
                layout[key] = {k: v for k, v in items.items() if allowed(k, "read")}
            else:
                layout[key] = [k for k in items if allowed(k, "read")]
        value = {"revision": value["revision"], "layout": layout}
    connection.send_result(msg["id"], value)


async def setup_layout(hass, entry, private):
    data = hass.data[DOMAIN]
    store = Store(hass, 1, DOMAIN + ".light_layout")
    value = await store.async_load() or {"revision": 0, "layout": {}}
    if not data.get("layout_registered"):
        websocket_api.async_register_command(hass, layout_command)
        data["layout_registered"] = True
    data["light_layout"] = dict(store=store, value=value, private=private, lock=asyncio.Lock())
    entry.async_on_unload(lambda: data.pop("light_layout", None))
