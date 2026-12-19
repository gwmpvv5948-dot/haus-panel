import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'custom_components/haus_panel'))
from shared_mood import household, display_name

class SharedMood(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,19,12,tzinfo=timezone.utc)
        self.state={"journal":{}}

    def run_action(self,action=None,seconds=0,name="Alex Beispiel"):
        return household(self.state,self.now+timedelta(seconds=seconds),100,"sunny",True,600,action,name)

    def test_multiple_users(self):
        self.assertEqual(self.run_action('visit')['score'],10)
        self.assertEqual(self.run_action('push',1)['score'],8)
        self.state=json.loads(json.dumps(self.state))
        other=self.run_action(None,2,'Kim')
        self.assertEqual(other['score'],8)
        self.assertEqual(other['recent']['name'],'Alex')
        self.assertEqual(other['angry_ms'],29000)
        self.assertTrue(self.run_action('pet',3,'Kim')['refused'])
        self.assertEqual(self.run_action('pet',4,'Kim')['score'],9)
        self.assertEqual(self.run_action('press',5,'Kim')['score'],8)
        self.assertEqual(self.run_action('nudge',6)['score'],7)
        self.assertEqual(self.run_action(None,1806)['score'],8)
        self.assertIsNone(self.run_action(None,1807)['recent'])
        self.assertEqual(self.state['temper']['people']['2026-12-19'],
                         {'Alex':{'push':2},'Kim':{'press':1,'pet':1}})
        self.assertNotIn('Alex',json.dumps(self.state['journal']))
        self.run_action(None,60*86400)
        self.assertFalse(self.state['temper']['people'])

    def test_visits_and_names(self):
        self.run_action('visit')
        self.run_action('visit',15,'Kim')
        self.assertEqual(self.run_action('visit',1800,'Kim')['factors']['Besuche'],1)
        for name in (None,'','a@example.org','<svg>'):
            self.assertEqual(display_name(name),'Jemand')
