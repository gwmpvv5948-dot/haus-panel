"""Exercise the actual WebSocket handler without loading a Home Assistant instance."""
import ast
import asyncio
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, Mock


class LayoutTest(unittest.IsolatedAsyncioTestCase):
    async def test_roles_and_concurrent_save(self):
        path = Path(__file__).resolve().parents[1] / "custom_components/haus_panel/light_layout.py"
        tree = ast.parse(path.read_text())
        handler = next(node for node in tree.body if getattr(node, "name", "") == "layout_command")
        handler.decorator_list = []
        tree.body = [handler]
        scope = {"DOMAIN": "haus_panel"}
        exec(compile(tree, str(path), "exec"), scope)
        command = scope["layout_command"]
        hass, connection, store = Mock(), Mock(), AsyncMock()
        runtime = dict(lock=asyncio.Lock(), store=store, private=False,
                       value={"layout": {}, "revision": 0})
        hass.data = {"haus_panel": {"light_layout": runtime}}
        layout = {"hidden": ["light.a"], "aliases": {"light.b": "Tisch"}}
        msg = dict(id=1, revision=0, layout=layout)
        connection.user.is_admin = False
        await command(hass, connection, msg)
        self.assertEqual(connection.send_error.call_args.args[1], "unauthorized")
        store.async_save.assert_not_awaited()
        connection.user.is_admin = True
        await command(hass, connection, msg)
        await command(hass, connection, msg)
        self.assertEqual(connection.send_error.call_args.args[1], "conflict")
        store.async_save.assert_awaited_once_with({"layout": layout, "revision": 1})
        hass.bus.async_fire.assert_called_once()
        connection.user.is_admin = False
        connection.user.permissions.check_entity = lambda key, _: key == "light.b"
        await command(hass, connection, {"id": 2})
        connection.send_result.assert_called_with(2, {
            "layout": {"aliases": {"light.b": "Tisch"}, "hidden": []}, "revision": 1})
        runtime["private"] = True
        await command(hass, connection, {"id": 3})
        self.assertEqual(connection.send_error.call_args.args[1], "unauthorized")
