"""Register Haus Panel and its static resources."""
import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_integration

from .ac import setup_memory
from .sleep import setup_sleep
from .const import DEFAULTS, DOMAIN, path_exists

_LOGGER = logging.getLogger(__name__)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load a single panel. Static paths survive config entry reloads."""
    data = hass.data.setdefault(DOMAIN, {})
    if not data.get("registered"):
        await hass.http.async_register_static_paths([
            StaticPathConfig("/haus_panel_files", str(Path(__file__).parent / "frontend"), False)
        ])
        data["registered"] = True

    version = (await async_get_integration(hass, DOMAIN)).version
    options = {**DEFAULTS, **entry.data, **entry.options, "version": str(version)}
    options["fleet_keys"] = {
        row.entity_id: row.translation_key
        for row in er.async_get(hass).entities.values()
        if row.platform == "tesla_fleet" and row.translation_key and not row.disabled_by
    }
    path = options["url_path"]
    if path_exists(hass, path):
        raise ConfigEntryError(f"Panel path /{path} already in use")
    await setup_sleep(hass)
    options["sleep_store"] = True
    await setup_memory(hass, entry, options)
    await panel_custom.async_register_panel(
        hass, webcomponent_name="haus-panel", frontend_url_path=path,
        module_url=f"/haus_panel_files/haus-panel.js?v={version}",
        sidebar_title=options["title"], sidebar_icon=options["icon"],
        require_admin=options["require_admin"], embed_iframe=False, config=options,
    )
    data["path"] = path
    entry.async_on_unload(entry.add_update_listener(_reload))
    _LOGGER.debug("Registered Haus Panel %s at /%s", version, path)
    return True


async def _reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove only our own sidebar entry."""
    if path := hass.data[DOMAIN].pop("path", None):
        frontend.async_remove_panel(hass, path)
    return True
