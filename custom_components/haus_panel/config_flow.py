"""Configuration and options for Haus Panel."""
import re

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector as sel

from .const import DEFAULTS, DOMAIN, path_exists


def sidebar(values):
    """Common fields for installation and subsequent updates."""
    return {
        vol.Required("title", default=values["title"]): sel.TextSelector(),
        vol.Required("icon", default=values["icon"]): sel.IconSelector(),
        vol.Required("url_path", default=values["url_path"]): sel.TextSelector(),
        vol.Required("require_admin", default=values["require_admin"]): sel.BooleanSelector(),
    }


def errors(hass, values, own=None):
    """Check path collisions and safe local SVG paths."""
    path = values["url_path"]
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", path):
        return {"url_path": "invalid_path"}
    if path != own and path_exists(hass, path):
        return {"url_path": "in_use"}
    svg = values.get("svg")
    if svg and (not re.fullmatch(r"(?:/config/www/)?[\w /.-]+\.svg", svg) or ".." in svg):
        return {"svg": "invalid_svg"}
    return {}


class HausFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Set up the sidebar entry."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        issues = {}
        if user_input is not None:
            issues = errors(self.hass, user_input)
            if not issues:
                await self.async_set_unique_id(DOMAIN)
                self._abort_if_unique_id_configured()
                return self.async_create_entry(title=user_input["title"], data=user_input)
        return self.async_show_form(
            step_id="user", data_schema=vol.Schema(sidebar(user_input or DEFAULTS)),
            errors=issues,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return HausOptions()


class HausOptions(config_entries.OptionsFlow):
    """Override discovery using native HA selectors."""

    async def async_step_init(self, user_input=None):
        entry = self.config_entry
        current = {**DEFAULTS, **entry.data, **entry.options}
        issues = {}
        if user_input is not None:
            issues = errors(self.hass, user_input, current["url_path"])
            if not issues:
                # A hidden energy field should retain its earlier selection.
                for key in getattr(self, "_hidden", []):
                    if key in current:
                        user_input[key] = current[key]
                return self.async_create_entry(title="", data=user_input)
        values = user_input or current
        fields = sidebar(values)

        def field(key, selector, default=vol.UNDEFINED):
            fields[vol.Optional(key, default=values.get(key, default))] = selector

        def entities(key, domain, multiple=False, default=vol.UNDEFINED, device=None):
            options = {"domain": domain, "multiple": multiple}
            if device:
                options["device_class"] = device
            field(key, sel.EntitySelector(options), default)

        field("areas", sel.AreaSelector({"multiple": True}), [])
        for key, device in [("locks", None), ("doors", "door"), ("windows", "window"),
                            ("garages", "garage_door")]:
            domain = "binary_sensor" if device else "lock"
            ids = [s.entity_id for s in self.hass.states.async_all(domain)
                   if not device or s.attributes.get("device_class") == device]
            entities(key, domain, True, ids, device)
        entities("gate_cover", "cover")
        field("gate_seconds", sel.NumberSelector({
            "min": 3, "max": 60, "step": 1, "unit_of_measurement": "s", "mode": "box"
        }), 8)
        field("gate_learn", sel.BooleanSelector(), True)
        field("gate_sunset", sel.BooleanSelector(), True)
        field("gate_habit", sel.BooleanSelector(), True)
        field("gate_minutes", sel.NumberSelector({
            "min": 1, "max": 180, "step": 1, "unit_of_measurement": "min", "mode": "box"
        }), 10)
        field("gate_confirm", sel.BooleanSelector(), True)
        entities("scenes", ["scene", "script"], True, [])
        entities("fan", "fan")
        entities("timer", "timer")
        entities("sonos", "media_player", True, [])
        entities("weather", "weather")
        entities("car", "sensor")
        entities("ev", "sensor")
        entities("water", "sensor")
        entities("circuits", "sensor", True, [])
        entities("hall", "light")
        entities("next", "input_datetime")
        entities("alarm", "alarm_control_panel")
        entities("ops_level", "sensor")
        entities("ops_ack", "input_boolean")
        entities("ops_yellow", "alert", True, [])
        sources = []
        if "energy" in self.hass.config.components:
            from homeassistant.components.energy.data import async_get_manager

            manager = await async_get_manager(self.hass)
            sources = (manager.data or {}).get("energy_sources", [])
        energy = ["solar", "house", "battery", "charge", "grid"]
        self._hidden = energy if any(s["type"] in ("grid", "solar", "battery") for s in sources) else []
        if not self._hidden:
            for field_name in energy:
                entities(field_name, "sensor")
        field("ueberschuss_schwelle_w", sel.NumberSelector({
            "min": 0, "max": 100000, "step": 50, "unit_of_measurement": "W", "mode": "box"
        }), 2000)
        entities("suggestions", ["switch", "sensor", "button", "input_boolean", "automation"], True, [])
        field("startbildschirm", sel.SelectSelector({
            "options": ["puls", "raeume", "energie", "grundriss"], "translation_key": "start"
        }), "puls")
        field("svg", sel.TextSelector())
        field("leistungsmodus", sel.BooleanSelector(), False)
        field("demo", sel.BooleanSelector(), False)
        return self.async_show_form(step_id="init", data_schema=vol.Schema(fields), errors=issues)
