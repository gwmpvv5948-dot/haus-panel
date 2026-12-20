import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "custom_components/haus_panel"))
from diary_topics import sample, select_topic, weather_turn, TOPICS
from diary_writer import cloud_request, evening_note


class TopicsTest(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 20, 5, tzinfo=timezone.utc)
        self.date = self.now.date()
        self.day = {}
        self.log = dict(born="2026-01-01", days={str(self.date): self.day})
        self.peaks = {}

    def row(self, state, seconds=0, unit=None, entity="a"):
        return SimpleNamespace(entity_id=entity, state=state, last_changed=self.now-timedelta(seconds=seconds),
                               attributes=dict(unit_of_measurement=unit))

    def observe(self, weather=None, **data):
        sample(self.log, self.now, {k: [k] for k in data}, data.get, weather, self.peaks)
        self.now += timedelta(minutes=5)
        return self.day["observations"]

    def test_night_and_cooldown(self):
        self.assertFalse(self.observe(garden=self.row("on", 3599), kitchen=self.row("unavailable")))
        self.observe(garden=self.row("on", 3600), kitchen=self.row("on"))
        self.assertEqual(select_topic(self.log, self.date), "dream")
        self.log["days"][str(self.date-timedelta(days=6))] = dict(topic="dream")
        self.assertEqual(select_topic(self.log, self.date), "early")

    def test_rain_and_units(self):
        self.assertFalse(self.observe(self.row("rainy"), window=self.row("on", 7199),
                                      attic=self.row("80", unit="°F"), batteries=self.row("0", unit="V")))
        flags = self.observe(self.row("rainy"), window=self.row("on", 7200), attic=self.row("29", unit="°C"),
                             batteries=self.row("10", unit="%"), car_charge=self.row("15", unit="%"))
        self.assertEqual(set(flags), {"rain_window", "battery", "car", "attic"})

    def test_same_sensor(self):
        self.observe(co2=self.row("2100", unit="ppm"))
        self.assertFalse(self.observe(co2=self.row("800", unit="ppm", entity="b")))
        self.assertIn("breath", self.observe(co2=self.row("800", unit="ppm")))

    def test_week(self):
        days = {str(self.date-timedelta(days=i)): dict(music=2, stats=dict(outside=[2, 20])) for i in range(1, 8)}
        self.log["days"].update(days)
        self.assertEqual(select_topic(self.log, self.date), "music_week")
        self.assertEqual(weather_turn(days, self.date, dict(outside=[-1, 10])), "frost")
        self.assertEqual(weather_turn(days, self.date, dict(outside=[14, 30])), "summer")
        days.popitem()
        self.assertIsNone(weather_turn(days, self.date, dict(outside=[-1, 10])))

    def test_only_selected_theme(self):
        for topic, (fact, line) in TOPICS.items():
            day = dict(topic=topic, observations=["PRIVATE"], stats={"peak_w": 6532})
            prompt = cloud_request(day, "Froh", {})["instructions"]
            self.assertIn(fact, prompt)
            self.assertNotRegex(prompt, "PRIVATE|6532")
            self.assertIn(line, evening_note(day, self.now))
            self.assertLessEqual(len(evening_note(day, self.now).split()), 35)

    def test_advent_history_and_rewrite(self):
        from diary_writer import prepare_themes
        from diary_topics import occasions
        from datetime import date
        self.assertEqual(occasions(date(2023, 12, 24)), ["advent4"])
        self.assertEqual(occasions(date(2026, 11, 29), True), ["birthday", "advent1"])
        self.day.update(story="Ich pfeife.", whistles=35, stress=True, stats=dict(
            music_minutes=320, festive_music=True, festive_multi=True, long_light=True))
        before = prepare_themes(self.log, self.date, self.day, rewrite=True)
        self.assertEqual(before["themes"], ["advent4", "festive_music", "long_light"])
        self.day.update(before)
        prompt = cloud_request(self.day, "Müde", {}, story_only=True)["instructions"]
        self.assertIn("vierte Advent", prompt)
        self.assertIn("mehreren Lautsprechern", prompt)
        self.assertNotIn("pfeif", prompt)
        self.assertIn("neue Pointe", prompt)
        self.day["stats"]["peak_w"] = 6000
        self.assertEqual(prepare_themes(self.log, self.date, self.day, rewrite=True), before)
        self.assertIn("Die Themen dürfen bleiben", prompt)
        self.assertIn("Fragen an meinen Rauchmelder.", prompt)
        self.assertIn("Alle zu Hause. Den ganzen Tag. Ich nicht.", prompt)

    def test_weekly_fallback(self):
        from diary_writer import prepare_themes
        today = self.date + timedelta(days=1)
        self.log["days"][str(today)] = dict(whistles=1)
        day = self.log["days"][str(today)]
        self.assertEqual(prepare_themes(self.log, today, day)["topic"], "whistles")
        self.log["days"][str(today - timedelta(days=7))] = dict(story="Ich habe gepfiffen.")
        self.assertIsNone(prepare_themes(self.log, today, day)["topic"])

    def test_playback_union_and_unavailable_light(self):
        from day_stats import playback_and_lights
        def event(hours, state, title=""):
            return SimpleNamespace(last_updated=self.now+timedelta(hours=hours), state=state,
                attributes=dict(media_content_type="music", media_title=title))
        rows = dict(a=[event(-1,"playing","Jingle Bell Rock"),event(2,"paused")],
                    b=[event(1,"playing"),event(3,"off")],
                    c=[event(0,"on"),event(1,"unavailable")])
        data = playback_and_lights(dict(speaker=["a","b"],child_light=["c"]),rows,self.now,self.now+timedelta(hours=6))
        self.assertEqual(data,dict(music_minutes=180, festive_music=True, festive_multi=False, long_light=False))
