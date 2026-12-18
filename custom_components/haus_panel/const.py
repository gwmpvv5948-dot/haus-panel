"""Shared constants for Hüttchen."""
DOMAIN = "haus_panel"
DEFAULTS = {
    "title": "Hüttchen",
    "icon": "huettchen:haus",
    "url_path": "haus",
    "require_admin": False,
}


def path_exists(hass, path):
    """Support versions before frontend.async_panel_exists was added."""
    from homeassistant.components import frontend

    if hasattr(frontend, "async_panel_exists"):
        return frontend.async_panel_exists(hass, path)
    return path in hass.data.get(frontend.DATA_PANELS, {})
