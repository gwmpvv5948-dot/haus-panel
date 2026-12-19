import json
from pathlib import Path
import runpy
import tempfile
import unittest

load = runpy.run_path(str(Path(__file__).parents[1] / "custom_components/haus_panel/private_profile.py"))["load_profile"]


class ProfileTest(unittest.TestCase):
    def test_profile(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "settings.json"
            self.assertIsNone(load(path))
            settings = {"childRooms": {"demo": "climate.demo"}, "queuePlayers": ["media_player.demo"]}
            path.write_text(json.dumps({**settings, "unused": "private"}))
            self.assertEqual(load(path), settings)
            for invalid in ({"childRooms": []}, {"queuePlayers": ["switch.demo"]}, []):
                path.write_text(json.dumps(invalid))
                with self.assertRaises(ValueError):
                    load(path)
