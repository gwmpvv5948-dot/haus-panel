"""Keep the last confirmed operating settings, even when the panel is closed."""
import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.storage import Store
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN

FIELDS = ("temperature", "fan_mode", "swing_mode", "preset_mode", "current_temperature",
          "fan_modes", "swing_modes", "hvac_modes", "preset_modes", "min_temp",
          "max_temp", "target_temp_step")


@websocket_api.websocket_command({vol.Required("type"): "haus_panel/ac_memory"})
@callback
def read_memory(hass, connection, msg):
    """Only return equipment readable by the requesting user."""
    memory = hass.data[DOMAIN].get("ac_memory", {})
    allowed = connection.user.permissions.check_entity
    connection.send_result(msg["id"], {
        key: val for key, val in memory.items() if allowed(key, "read")
    })


async def setup_memory(hass, entry, options):
    data = hass.data[DOMAIN]
    if "ac_store" not in data:
        store = Store(hass, 1, DOMAIN + ".ac_memory")
        data["ac_memory"] = await store.async_load() or {}
        data["ac_store"] = store
        websocket_api.async_register_command(hass, read_memory)
    memory = data["ac_memory"]
    registry = er.async_get(hass)
    chosen = options.get("ac_devices", [])

    @callback
    def remember(state):
        if not state or state.state in ("unknown", "unavailable"):
            return
        key = state.entity_id
        attrs = state.attributes
        if key not in chosen and len(set(attrs.get("hvac_modes") or []) & {
            "heat", "cool", "dry", "fan_only"
        }) < 2:
            return
        snap = {k: attrs[k] for k in FIELDS if attrs.get(k) is not None}
        snap["mode"] = state.state
        device = registry.async_get(key)
        if device and device.device_id:
            for item in er.async_entries_for_device(registry, device.device_id):
                if item.domain != "select":
                    continue
                row = hass.states.get(item.entity_id)
                if not row or row.state in ("unavailable", "unknown"):
                    continue
                label = (item.entity_id + " " + row.name).lower()
                for field, names in (("fan_mode", ("fan", "lüfter")),
                                     ("swing_mode", ("swing", "lamelle"))):
                    if any(n in label for n in names):
                        snap.setdefault(field, row.state)
        old = memory.get(key, {})
        new = {"last": snap, "run": old.get("run") if state.state == "off" else snap}
        if new != old:
            memory[key] = new
            data["ac_store"].async_delay_save(lambda: memory, 1)

    @callback
    def changed(event):
        key = event.data["entity_id"]
        if key.startswith("climate."):
            remember(event.data["new_state"])
        elif key.startswith("select."):
            item = registry.async_get(key)
            if item and item.device_id:
                for other in er.async_entries_for_device(registry, item.device_id):
                    if other.domain == "climate":
                        remember(hass.states.get(other.entity_id))

    entry.async_on_unload(hass.bus.async_listen("state_changed", changed))
    for state in hass.states.async_all("climate"):
        remember(state)
