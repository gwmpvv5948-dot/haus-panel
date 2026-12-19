from pathlib import Path
import sys
import unittest
from types import SimpleNamespace
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'custom_components/haus_panel'))
from day_stats import summarize


class StatsTest(unittest.TestCase):
    def test_scoped_extrema(self):
        def row(n, unit):
            return SimpleNamespace(state=str(n), attributes={'unit_of_measurement':unit})
        weather = SimpleNamespace(state="cloudy", attributes={"temperature":-2.1, "temperature_unit":"°C"})
        sources = dict(co2=['sensor.a','sensor.b'], noise=['sensor.sound'],
                       outside=['weather.home'], inside=['sensor.t'])
        history = {'sensor.a':[row(980,'ppm'),row(1378,'ppm')], 'sensor.b':[row(2200,'ppm')],
                   'sensor.sound':[row(36,'dB'),row(48,'dB'),row('unknown','dB'),row(99,'ppm')],
                   'weather.home':[weather], 'sensor.t':[row(102.5,'°C'),row(20.3,'°C'),row('nan','°C')],
                   'sensor.extra':[row(5000,'ppm')]}
        self.assertEqual(summarize(sources,history),
                         dict(co2=[980,2200],noise=[36,48],outside=[-2.1,-2.1],inside=[20.3,20.3]))
        self.assertEqual(summarize(sources,{}),{})

    def test_highlights(self):
        from datetime import datetime
        from diary_writer import daily_highlight, with_highlight, cloud_request, GROUPS, addressed
        now=datetime(2026,12,19,21)
        stats={'co2':[700,1200],'noise':[36,48],'inside':[18,22],'outside':[3,8],'peak_w':5000}
        day={'stats':stats,'notices':39,'stress':True,'shoves':17,'secret':'PRIVATE'}
        self.assertIsNone(daily_highlight(day))
        stats['co2'][1]=3000
        self.assertEqual(daily_highlight(day),'co2')
        stats['peak_w']=5000.1
        self.assertEqual(daily_highlight(day),'peak_w')
        line=with_highlight('Test',day,now)
        self.assertIn('meine verschwenderischen Bewohner haben wohl zu viel Geld',line)
        self.assertNotRegex(line,r"\d")
        self.assertEqual(addressed(line,day,now),line)
        payload=cloud_request(day,'Müde',{})
        for token in ['5000','3000','PRIVATE','39 neue','17-mal','stickig']:
            self.assertNotIn(token,str(payload))
        self.assertIn('Stromspitze',payload['instructions'])
        self.assertEqual(len(payload['structure']),51)
        self.assertEqual([n for _,n in GROUPS],[15,10,10,5,5,5])
        self.assertIsNone(daily_highlight({'stats':{'noise':[36,48,55],'inside':['PRIVATE',20],'outside':[0,float('nan')]}}))

    def test_peak_and_baseline(self):
        from datetime import date,timedelta
        from day_stats import unusual_usage
        rows=[SimpleNamespace(state=v,attributes={'unit_of_measurement':u})
              for v,u in [('unknown','W'),('8200','Wh'),('5.1','kW'),('900','W')]]
        self.assertEqual(summarize({'peak_w':['sensor.p']},{'sensor.p':rows}),{'peak_w':5100})
        now=date(2026,12,19)
        days={(now-timedelta(days=i)).isoformat():{'stats':{'water':100},'stats_until':'21:00'} for i in range(1,8)}
        self.assertEqual(unusual_usage({'water':200},days,now),'water')
        self.assertIsNone(unusual_usage({'water':199},days,now))
        days.popitem()
        self.assertIsNone(unusual_usage({'water':200},days,now))

    def test_usage_summary(self):
        from day_stats import meter_totals
        from diary_writer import cloud_request
        sources={'doors':['binary_sensor.a','binary_sensor.b'], 'power':['sensor.p'],
                 'heat':['sensor.h'], 'water':['sensor.w']}
        def rows(states):
            return [SimpleNamespace(state=s) for s in states.split()]
        stats=summarize(sources, {'binary_sensor.a':rows('on off on on unavailable on off on'),
                                 'binary_sensor.b':rows('off unknown on off on')})
        self.assertEqual(stats,{'doors':3})
        self.assertEqual(summarize(sources,{}),{})
        meters={k:SimpleNamespace(state=n,attributes={'unit_of_measurement':u}) for k,n,u in
                [('sensor.p','2.996','kWh'),('sensor.h','0.30','kWh'),('sensor.w','45','L')]}
        stats.update(meter_totals(sources, meters.get))
        self.assertEqual(stats,{'doors':3,'power':3,'heat':0.3,'water':45})
        text=cloud_request({'stats':stats},'Müde',{})['instructions']
        for token in ['Stromverbrauch 3 kWh','Heizwärme 0,3 kWh','Wasserverbrauch 45 Liter','Türöffnungen 3']:
            self.assertNotIn(token,text)
        self.assertNotIn('binary_sensor',text)
        self.assertNotIn('sensor.p',text)

    def test_joke_tips_are_part_of_the_fifty_thoughts(self):
        from diary_writer import cloud_request
        fields=cloud_request({},'Glücklich',{})['structure']
        self.assertEqual(len(fields),51)
        tips=[v['description'] for v in fields.values() if 'unsinniger Tipp' in v['description']]
        self.assertEqual(len(tips),3)
        for label in ('Ernährung','Geld','Haushalt'):
            self.assertTrue(any(label in tip for tip in tips))
