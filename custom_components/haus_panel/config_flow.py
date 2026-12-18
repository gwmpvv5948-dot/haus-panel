"""Configuration and options for Hüttchen."""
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
    if bool(values.get("gate_impulse")) != bool(values.get("gate_contact")) or (
        values.get("gate_cover") and values.get("gate_impulse")
    ):
        return {"gate_impulse": "invalid_gate"}
    opts = values.get("security_options", {})
    if (not isinstance(opts, dict) or type(opts.get("night_hour", 22)) is not int
            or not 0 <= opts.get("night_hour", 22) <= 23
            or not isinstance(opts.get("hidden", []), list)
            or any(not isinstance(opts.get(k, {}), dict)
                   or not all(isinstance(v, str) for v in opts.get(k, {}).values())
                   for k in ("aliases", "names"))):
        return {"security_options": "invalid_security"}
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
    MINOR_VERSION = 2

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
                if user_input.pop("ac_assign", False):
                    self._pending = user_input
                    self._devices = user_input.get("ac_devices") or [
                        state.entity_id for state in self.hass.states.async_all("climate")
                        if len(set(state.attributes.get("hvac_modes") or []) & {
                            "heat", "cool", "dry", "fan_only"
                        }) >= 2
                    ]
                    if self._devices:
                        return await self.async_step_equipment()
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
        for key in ("air_index", "air_outdoor", "air_temperature"):
            entities(key, "sensor")
        field("air_rooms", sel.AreaSelector({"multiple": True}), [])
        field("air_recommend", sel.BooleanSelector(), True)
        field("air_notify", sel.BooleanSelector(), True)
        field("air_options", sel.ObjectSelector(), {})
        for key, device in [("locks", None), ("doors", "door"), ("windows", "window"),
                            ("garages", "garage_door")]:
            domain = "binary_sensor" if device else "lock"
            ids = [s.entity_id for s in self.hass.states.async_all(domain)
                   if not device or s.attributes.get("device_class") == device]
            entities(key, domain, True, ids, device)
        entities("gate_cover", "cover")
        entities("gate_impulse", ["button", "switch", "script"])
        entities("gate_contact", "binary_sensor")
        field("security_options", sel.ObjectSelector(), {
            "night_hour": 22, "aliases": {}, "names": {}, "hidden": []
        })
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
        entities("ac_devices", "climate", True, [])
        field("fleet_devices", sel.DeviceSelector({
            "filter": [{"integration": "tesla_fleet"}], "multiple": True,
        }), [])
        field("fleet_options", sel.ObjectSelector(), {
            "home_only": False, "pressure_min": 2.5, "pressure_delta": 0.3,
            "assignments": {},
        })
        field("ac_assign", sel.BooleanSelector(), False)
        field("ac_start", sel.BooleanSelector(), True)
        field("ac_eta", sel.BooleanSelector(), True)
        for key, low, high, step, unit, default in (
            ("vent_max", 30, 180, 5, "min", 120),
            ("vent_minutes", 5, 120, 5, "min", 20),
            ("vent_threshold", 500, 3000, 50, "ppm", 1000),
            ("ac_heat", 16, 30, 0.5, "°C", 22),
            ("ac_cool", 16, 30, 0.5, "°C", 23),
            ("ac_delay", 0, 3000, 50, "ms", 800),
        ):
            field(key, sel.NumberSelector({
                "min": low, "max": high, "step": step, "unit_of_measurement": unit, "mode": "box"
            }), default)
        for key in ("vent_co2", "vent_humidity", "vent_filter"):
            entities(key, "sensor")
        entities("vent_plan", ["automation", "schedule"])
        entities("vent_timer", "timer")
        field("vent_suggest", sel.BooleanSelector(), True)
        entities("fan", "fan")
        entities("timer", "timer")
        entities("sonos", "media_player", True, [])
        field("media_options", sel.ObjectSelector(), {
            "max_volume": 60, "cover_colors": True, "timer_steps": [15, 30, 45, 60, 90],
        })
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
        self._hidden = ["ac_sensors"]
        if any(s["type"] in ("grid", "solar", "battery") for s in sources):
            self._hidden.extend(energy)
        if "solar" not in self._hidden:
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

    async def async_step_equipment(self, user_input=None):
        """One optional group of native selectors per climate entity."""
        assignments = dict(self._pending.get("ac_sensors", {}))
        if user_input is not None:
            assignments[self._devices.pop(0)] = user_input
            self._pending["ac_sensors"] = assignments
            if not self._devices:
                return self.async_create_entry(title="", data=self._pending)
        entity_id = self._devices[0]
        state = self.hass.states.get(entity_id)
        old = assignments.get(entity_id, {})
        fields = {}
        for key in ("room", "power", "energy", "daily", "outdoor", "humidity", "plan"):
            selector = sel.AreaSelector() if key == "room" else sel.EntitySelector({
                "domain": ["automation", "schedule", "calendar"] if key == "plan" else "sensor"
            })
            fields[vol.Optional(key, default=old.get(key, vol.UNDEFINED))] = selector
        return self.async_show_form(
            step_id="equipment", data_schema=vol.Schema(fields),
            description_placeholders={"device": state.name if state else entity_id},
        )
