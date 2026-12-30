"""Register Hüttchen and its static resources."""
from hashlib import sha256
import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_integration

from .private_profile import load_profile
from .ac import setup_memory
from .sleep import setup_sleep
from .life_api import setup_life
from .light_layout import setup_layout
from .const import DEFAULTS, DOMAIN, path_exists

_LOGGER = logging.getLogger(__name__)


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Upgrade the original sidebar defaults without replacing custom names or icons."""
    if entry.version != 1:
        return False
    if entry.minor_version >= 3:
        return True
    data, options = dict(entry.data), dict(entry.options)
    title = entry.title
    if entry.minor_version < 2:
        legacy = {"Haus", "Haus Panel"}
        if title in legacy:
            title = DEFAULTS["title"]
        for values in (data, options):
            if values.get("title") in legacy:
                values["title"] = DEFAULTS["title"]
    for values in (data, options):
        if values.get("icon") == "mdi:home-heart":
            values["icon"] = DEFAULTS["icon"]
    hass.config_entries.async_update_entry(
        entry, data=data, options=options, minor_version=3, title=title,
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load a single panel. Static paths survive config entry reloads."""
    data = hass.data.setdefault(DOMAIN, {})
    if not data.get("registered"):
        await hass.http.async_register_static_paths([
            StaticPathConfig("/haus_panel_files", str(Path(__file__).parent / "frontend"), False)
        ])
        # Register the icon even when a different dashboard opens first.
        frontend.add_extra_js_url(hass, "/haus_panel_files/huettchen-icon.js?v=1")
        from .party_catalog import register
        register(hass)
        data["registered"] = True

    version = (await async_get_integration(hass, DOMAIN)).version
    # The loader imports a content-addressed bundle. Version the loader too,
    # even when a local frontend update keeps the integration release number.
    loader = Path(__file__).parent / "frontend" / "panel-loader.js"
    revision = sha256(await hass.async_add_executor_job(loader.read_bytes)).hexdigest()[:16]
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
    if not options.get("demo"):
        profile = await hass.async_add_executor_job(
            load_profile, Path(hass.config.path("haus-panel-private.json"))
        )
        if profile is not None:
            options["household"] = profile
        await setup_life(hass, entry, options)
        await setup_layout(hass, entry, options["require_admin"])
    options["sleep_store"] = True
    await setup_memory(hass, entry, options)
    await panel_custom.async_register_panel(
        hass, webcomponent_name="haus-panel", frontend_url_path=path,
        module_url=f"/haus_panel_files/panel-loader.js?v={version}&loader={revision}",
        sidebar_title=options["title"], sidebar_icon=options["icon"],
        require_admin=options["require_admin"], embed_iframe=False, config=options,
    )
    data["path"] = path
    entry.async_on_unload(entry.add_update_listener(_reload))
    _LOGGER.debug("Registered Hüttchen %s at /%s", version, path)
    return True


async def _reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove only our own sidebar entry."""
    if path := hass.data[DOMAIN].pop("path", None):
        frontend.async_remove_panel(hass, path)
    return True
