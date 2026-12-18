"""Run with python3 -m unittest discover -s tests."""
import json
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'custom_components/haus_panel'))
from life import advance, life_context, newborn, pet, sleeping, NEEDS


class LifeTest(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 2, 1, 21, 30, tzinfo=timezone.utc)
        self.start = self.now.timestamp()
        self.state = newborn(self.start)

    def test_midnight_and_restart(self):
        advance(self.state, self.start + 3600, timezone.utc)
        self.assertAlmostEqual(self.state['energy'], 73)
        restored = json.loads(json.dumps(self.state))
        advance(restored, self.start + 4 * 3600, timezone.utc)
        self.assertEqual(restored['energy'], 100)
        self.assertEqual(life_context(restored, self.now.replace(hour=1))['activity'], 'traeumen')
        self.assertFalse(sleeping(restored['plan'], self.now.replace(hour=6, minute=0)))

    def test_climate_and_bounds(self):
        for i in range(1, 13):
            advance(self.state, self.start + i * 300, timezone.utc, 34)
        self.assertLess(self.state['comfort'], 50)
        self.assertEqual(life_context(self.state, self.now)['mood'], 'Unbehaglich')
        advance(self.state, self.start + 365 * 86400, timezone.utc)
        for key in NEEDS:
            self.assertTrue(0 <= self.state[key] <= 100)

    def test_pet_rate_and_context(self):
        self.state['plan']['temperature'] = 'sensor.private'
        for i in range(15):
            pet(self.state, self.start + i)
        context = life_context(self.state, self.now)
        self.assertEqual(context['affection'], 54)
        self.assertEqual(context['activity'], 'kuscheln')
        self.assertNotIn('sensor.private', str(context))
        self.assertNotIn('plan', context)

    def test_self_play(self):
        self.state['plan']['start'] = '06:00'
        self.state['interest'] = 20
        advance(self.state, self.start + 300, timezone.utc)
        self.assertGreater(self.state['interest'], 50)
        self.assertEqual(life_context(self.state, self.now.replace(minute=35))['activity'], 'tanzen')
