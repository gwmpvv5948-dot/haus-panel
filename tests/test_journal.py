import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'custom_components/haus_panel'))
from journal import observe, diary, record_pet, character
from life import newborn


class JournalTest(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 18, 23, 45, tzinfo=timezone(timedelta(hours=1)))
        self.state = newborn(self.now.timestamp())

    def test_diary_read_permissions(self):
        log = dict(born="2026-12-01", since="2026-12-01", days={
            "2026-12-18": dict(stats={"water": 45}, provider="openai", story="Hallo", evening_note="Alt", alarms=2),
            "2026-12-17": dict(evening_note="Regen", observations=["car"]),
            "2026-12-16": dict(pets=5)})
        self.assertEqual(diary(log, self.now)["days"], [
            dict(date="2026-12-18", story="Hallo"), dict(date="2026-12-17", story="Regen")])
        admin = diary(log, self.now, admin=True)["days"][0]
        self.assertEqual(admin["stats"]["water"], 45)
        self.assertNotIn("provider", admin)

    def test_websocket_diary_roles(self):
        import ast
        from types import SimpleNamespace
        from journal import memories
        from life import life_context
        tree = ast.parse((Path(__file__).resolve().parents[1] / 'custom_components/haus_panel/life_api.py').read_text())
        handler = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == 'life_command')
        handler.decorator_list = []
        scope = dict(DOMAIN="haus_panel", dt_util=SimpleNamespace(now=lambda: self.now),
                     diary=diary, memories=memories, character=character, life_context=life_context)
        exec(compile(ast.Module(body=[handler], type_ignores=[]), "life_api.py", "exec"), scope)
        observe(self.state, self.now, "ruhen", "rainy")
        day = self.state["journal"]["days"][self.now.date().isoformat()]
        day.update(story="Hallo", stats={"water":45}, alarms=2, provider="openai", stress=True)
        runtime = dict(state=self.state, private=False, mood=lambda *args: {})
        hass = SimpleNamespace(data={"haus_panel":{"life":runtime}})
        for admin in (True, False):
            result = {}
            user = SimpleNamespace(is_admin=admin, name="Test")
            conn = SimpleNamespace(user=user, send_result=lambda _, value: result.update(value))
            scope["life_command"](hass, conn, dict(id=1, journal=True))
            row = result["diary"]["days"][0]
            self.assertNotIn("provider", row)
            self.assertEqual("sources" in result, admin)
            if admin:
                self.assertEqual(row["stats"], {"water":45})
                self.assertEqual(row["alarms"], 2)
            else:
                self.assertEqual(set(row), {"date", "story"})

    def test_existing_life_restart_and_duplicates(self):
        self.state['last_pet'] = self.now.timestamp() - 3
        self.state['played'] = self.now.timestamp() - 120
        for _ in range(3):
            observe(self.state, self.now, 'ruhen', 'rainy', True, 2.55)
            self.state = json.loads(json.dumps(self.state))
        log = self.state['journal']
        row = diary(log, self.now, admin=True)['days'][0]
        self.assertEqual([row[k] for k in ('pets','plays','music','rests','milestone')], [1]*5)
        self.assertTrue(row['rain'])
        self.assertNotIn('record',row)
        self.assertNotIn('last_pet',diary(log,self.now))

    def test_age_rollover_and_records(self):
        observe(self.state,self.now,'pfeifen','sunny',False,4.0)
        tomorrow = self.now + timedelta(minutes=20)
        observe(self.state,tomorrow,'traeumen','rainy',False,0)
        observe(self.state,tomorrow+timedelta(hours=12),'tanzen','unknown',False,5.8)
        observe(self.state,tomorrow+timedelta(hours=13),'tanzen',None,False,float('nan'))
        days=diary(self.state['journal'],tomorrow,admin=True)['days']
        self.assertEqual(days[0]['solar'],5.8)
        self.assertTrue(days[0]['record'])
        self.assertEqual(days[0]['changes'],1)
        self.assertNotIn('milestone',days[0])
        self.assertEqual(days[1]['date'],'2026-12-18')

    def test_bounded_traits_and_retention(self):
        observe(self.state,self.now,'ruhen')
        log=self.state['journal']
        for _ in range(100):
            record_pet(self.state,self.now)
        score=character(log,self.now.date())['cuddly']
        self.assertGreater(score,0)
        self.assertLess(score,20)
        for i in range(1,63):
            later=self.now+timedelta(days=i)
            observe(self.state,later,'pfeifen','sunny',True,2)
        traits=character(log,later.date())
        self.assertEqual(traits['cuddly'],0)
        self.assertGreater(traits['musical'],score)
        self.assertEqual(len(log['days']),60)
        self.assertEqual(log['born'],'2026-12-18')
        self.assertIn(30,[d.get('milestone') for d in log['days'].values()])

class WriterTest(unittest.TestCase):
    def test_deadline(self):
        from diary_writer import due
        now = datetime(2026,12,18,21)
        self.assertTrue(due({},now))
        self.assertFalse(due({},now-timedelta(seconds=1)))
        self.assertFalse(due({"story":"ok","provider":"openai"},now))
        self.assertFalse(due({"cloud_attempted":1,"attempts":3},now))
        self.assertFalse(due({"cloud_attempted":1,"attempted":now.timestamp()-50},now))

    def test_local(self):
        from diary_writer import request, extract
        payload = request({"pets":4,"shoves":2,"title":"PRIVATE"}, "Entspannt", {"cuddly":30})
        self.assertEqual(payload[0]["entity_id"], "ai_task.huttchen_lokal")
        self.assertNotIn("PRIVATE",str(payload))
        self.assertNotIn("gestreichelt",str(payload))
        from diary_writer import cloud_request
        def prompt(pets, shoves):
            return cloud_request(dict(pets=pets, shoves=shoves), "Müde", {})["instructions"]
        self.assertEqual(prompt(9,4),prompt(0,0))
        self.assertIn("Zuwendung",prompt(10,0))
        self.assertIn("Geschubse",prompt(0,5))
        self.assertEqual(prompt(10,5).count("Nebensatz"),1)
        self.assertNotIn("Geschubse",prompt(10,5))
        self.assertIsNone(extract({"data":{"eintrag":"<script>Ich fühle mich gut</script>"}}))
        self.assertEqual(extract({"data":{"eintrag":"Heute pfiff ich.","gedanke":"Mir geht es gut."}}),
                         "Heute pfiff ich. Mir geht es gut.")


class CloudTest(unittest.IsolatedAsyncioTestCase):
    async def test_daily_limit_and_fallback(self):
        from diary_writer import CLOUD, TASK, compose
        now = datetime(2026,12,18,21)
        for scenario in ("success", "failure", "invalid", "offline"):
            calls, saves = [], []
            day = {"pets":2, "secret":"PRIVATE"}
            if scenario == "success":
                day["story"] = "old"
            async def save():
                saves.append(day.copy())
            async def generate(payload):
                calls.append(payload["entity_id"])
                self.assertNotIn("PRIVATE",str(payload))
                if calls[-1] == CLOUD:
                    self.assertTrue(saves[-1]["cloud_attempted"])
                    if scenario == "failure":
                        raise TimeoutError()
                    if scenario == "invalid":
                        return {}
                    return {"data":dict(ThoughtTest.drafts, eintrag2="Ich genieße heute meine Ruhe.")}
                return {"data":{"eintrag":"Ich bin heute ganz entspannt."}}
            for i in range(3):
                await compose(day,"Entspannt",{},now+timedelta(minutes=5*i),
                              lambda k: k != CLOUD or scenario != "offline",save,generate)
            self.assertEqual(calls.count(CLOUD),int(scenario!="offline"))
            self.assertEqual(calls.count(TASK),0 if scenario=="success" else 2)
            self.assertEqual(day["provider"],"openai" if scenario=="success" else "ollama")

class ActivityTest(unittest.TestCase):
    def test_activity(self):
        from journal import attention, alarm_cards
        from diary_writer import cloud_request, brief
        d = datetime(2026,12,18).date()
        log = {"days":{}}
        today = lambda: log['days'][d.isoformat()]
        attention(log,d,'app',{'window':False})
        attention(log,d,'app',{'window':True})
        attention(log,d,'app',{'window':True})
        def update(state):
            prev=log["active_cards"].get("ha",{})
            attention(log,d,'ha',alarm_cards({'warn':state},'level',{'warn'},None,prev))
        for state in ['on','off','unavailable','off']:
            update(state)
        self.assertEqual((today()['notices'],today()['alarms']),(2,2))
        self.assertFalse(today()['stress'])
        update('idle')
        update('on')
        self.assertTrue(today()['stress'])
        self.assertIn('stressigen',cloud_request(today(),'Müde',{})['instructions'])
        self.assertFalse(attention(log,d+timedelta(days=1),'ha',{'warn':True}))
        self.assertEqual(brief('Heute muss ich lachen. Zweiter Satz. Dritter Satz.',today()),
                         'Heute war es ganz schön stressig! Heute muss ich lachen.')
        self.assertLessEqual(len(brief('Heute bin ich froh. '+'a '*40,{}).split()),35)
        self.assertTrue(attention(log,d,'app',{str(i):False for i in range(8)}))
        self.assertTrue(today()['notices']>=8)

    def test_stress_without_alarm(self):
        from journal import attention
        d=datetime(2026,12,18).date()
        log={"days":{}}
        for n in range(1,9):
            attention(log,d,'app',{str(n):False})
            self.assertEqual(log["days"][d.isoformat()]["stress"],n>=8)

class LifeUnloadTest(unittest.TestCase):
    def test_cleanup_returns_none(self):
        import ast
        tree = ast.parse((Path(__file__).resolve().parents[1] / 'custom_components/haus_panel/life_api.py').read_text())
        cleanup = next(node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name == 'unload_life')
        scope = {'callback':lambda f:f,'data':{'life':{'state':{}},'life_store':1}}
        exec(compile(ast.Module(body=[cleanup],type_ignores=[]),'life_api.py','exec'),scope)
        self.assertIsNone(scope['unload_life']())
        self.assertEqual(scope['data'],{'life_store':1})
        self.assertIsNone(scope['unload_life']())

class ThoughtTest(unittest.IsolatedAsyncioTestCase):
    drafts = dict(eintrag1="Heute hatte ich Spaß.", eintrag2="Ich gönne meinem Dach heute eine Pause.",
                  eintrag3="Ich brauche neue Ohren.", eintrag4="Ich beantrage Urlaub.",
                  eintrag5="Ich bleibe heute liegen.", rangfolge="2,5,1,4,3")

    def test_rewrite_keeps_topics_but_filters_earlier_endings(self):
        from diary_writer import previous_punchlines, ranked_entries, opening
        now = datetime(2026, 12, 20, 21)
        old = dict(story=self.drafts["eintrag2"], alternatives=[self.drafts["eintrag3"]])
        day = dict(past_punchlines=previous_punchlines(old), alternatives=[self.drafts["eintrag4"]])
        fresh = opening(now) + " freuen sich auf die Feiertage. Alle zu Hause. Den ganzen Tag. Ich nicht."
        data = dict(self.drafts, eintrag1=fresh, eintrag3="Ich brauche neue Ohren!")
        entries = ranked_entries({"data":data}, day, now)
        self.assertEqual(len(entries), 2)
        self.assertEqual(entries[-1], fresh)

    def test_ranking(self):
        from diary_writer import ranked_entries
        now = datetime(2026, 12, 20, 21)
        data = dict(self.drafts, eintrag2="<script>Ich bin falsch.</script>", eintrag3=self.drafts["eintrag1"])
        entries = ranked_entries({"data":data}, {"story":self.drafts["eintrag5"]}, now)
        self.assertEqual(len(entries), 2)
        self.assertIn("Spaß", entries[0])
        self.assertIn("Urlaub", entries[1])
        data["rangfolge"] = "1,1,2,3,4"
        self.assertFalse(ranked_entries({"data":data}, {}, now))

    async def test_early_entry_prevents_second_cloud_request(self):
        from diary_writer import compose
        day, calls = {}, []
        async def generate(payload):
            calls.append(payload)
            return {'data': self.drafts}
        async def save():
            pass
        for hour, manual in [(15,False),(15,True),(16,True),(21,False)]:
            await compose(day, 'Müde', {}, datetime(2026,12,19,hour), lambda k: True,
                          save, generate, manual=manual)
            self.assertEqual(len(calls), 0 if hour == 15 and not manual else 2)
        self.assertEqual(day['provider'], 'openai')

    async def test_rewrite_only_requests_story(self):
        from diary_writer import rewrite_entry, due
        day = dict(story="alt", provider="openai", thoughts=["alt"], shoves=6)
        now = datetime(2026,12,19,15)
        calls = []
        async def generate(payload):
            calls.append(payload)
            self.assertEqual(set(payload["structure"]), set(self.drafts))
            self.assertIn("Nebensatz", payload["instructions"])
            self.assertNotIn("Gedanken für morgen", payload["instructions"])
            return {"data": self.drafts}
        text = await rewrite_entry(day, "Müde", {}, now, generate)
        self.assertIn("Dach", text[0])
        self.assertEqual(len(text), 5)
        self.assertEqual(len(calls), 1)
        self.assertEqual(day["thoughts"], ["alt"])
        self.assertFalse(due(day, now.replace(hour=21)))

    def test_adopt_reviewed_entry(self):
        from diary_writer import adopt_entry
        day = dict(story="Alt.", alternatives=["Andere Pointe."], thoughts=["Morgen"])
        text = "Liebes Tagebuch, meine Bewohner hatten heute stundenlang Musik an. Ich hab schon ganz gern was um die Ohren. Am liebsten Dämmwolle."
        now = datetime(2026,12,20,22)
        adopt_entry(day, text, now)
        self.assertEqual(day["story"], text)
        self.assertEqual(day["thoughts"], ["Morgen"])
        self.assertEqual(day["alternatives"], [])
        self.assertIn("andere pointe", day["past_punchlines"])
        with self.assertRaises(ValueError):
            adopt_entry(day, "Liebes Tagebuch, meine Bewohner <script>", now)
        self.assertEqual(day["story"], text)

    async def test_independent_tasks(self):
        from diary_writer import compose, CLOUD, THOUGHTS
        for failed in (CLOUD, THOUGHTS):
            day = {}
            async def save():
                pass
            async def generate(payload):
                self.assertIn("thoughts_attempted", day)
                self.assertIn("cloud_attempted", day)
                if payload["entity_id"] == failed:
                    raise TimeoutError()
                if payload["entity_id"] == CLOUD:
                    return {"data":self.drafts}
                return {"data":{"gedanke1":"Ich war gestern müde."}}
            await compose(day, "Müde", {}, datetime(2026,12,20,21),
                          lambda k: k in (CLOUD, THOUGHTS), save, generate)
            self.assertEqual(bool(day.get("story")), failed != CLOUD)
            self.assertEqual(bool(day.get("thoughts")), failed != THOUGHTS)

    async def test_daily_batch(self):
        from diary_writer import compose, thought_batch
        from journal import memories
        now = datetime(2026,12,18,21)
        calls=[]
        day={'pets':5,'shoves':2}
        async def generate(payload):
            calls.append(payload)
            if payload["entity_id"] == "ai_task.huttchen_tagebuch":
                self.assertEqual(set(payload["structure"]), set(self.drafts))
                return {"data":self.drafts}
            self.assertEqual(payload["entity_id"], "ai_task.huttchen_gedanken")
            self.assertIn('50 unterschiedliche',payload['instructions'])
            self.assertEqual(set(payload['structure']),{f'gedanke{i}' for i in range(1,51)})
            return {'data':{f'gedanke{i}':f'Gedanke {i}' for i in range(1,51)}}
        snapshots=[]
        async def save():
            snapshots.append(json.dumps(day))
        for _ in range(2):
            await compose(day,'Müde',{},now,lambda k:True,save,generate)
        self.assertEqual(len(calls),2)
        day=json.loads(snapshots[-1])
        self.assertEqual(len(day['thoughts']),50)
        self.assertIn("Dach", day["story"])
        self.assertEqual(len(day["alternatives"]), 4)
        log={'days':{'2026-12-18':day},'since':'2026-12-18','born':'2026-12-18'}
        self.assertNotIn('thoughts',diary(log,now,admin=True)['days'][0])
        self.assertFalse(memories(log,now.date())['thoughts'])
        tomorrow=memories(log,now.date()+timedelta(days=1))
        self.assertEqual(len(tomorrow['thoughts']),50)
        self.assertEqual(tomorrow['facts'],[dict(age=1,pets=5,shoves=2)])
        self.assertEqual(memories(log,now.date()+timedelta(days=8))['facts'],[])
        self.assertFalse(thought_batch({'data':{'gedanke1':'<script>','gedanke2':'x'*200}}))

class AddressTest(unittest.TestCase):
    def test_address_cycle(self):
        from diary_writer import opening, addressed, evening_note, cloud_request
        starts=set()
        for i in range(13):
            now=datetime(2026,12,19,21)+timedelta(days=i)
            prefix=opening(now)
            starts.add(prefix)
            self.assertIn(prefix,cloud_request({},'Müde',{},prefix)['instructions'])
            text=prefix+' haben mich gekrault. Ich schnurre!'
            self.assertEqual(addressed(text,{},now),text)
            self.assertIsNone(addressed('Ihr seid ja laut!',{},now))
            self.assertTrue(addressed('Ich schnurre heimlich.',{},now).startswith(prefix))
            self.assertTrue(addressed(prefix+' hatten Stress. Ich auch!',{'stress':True},now).startswith(prefix))
            for key in ('pets','shoves','music','rain','stress','other'):
                self.assertTrue(evening_note({key:1},now).startswith(prefix))
        self.assertEqual(len(starts),11)
        self.assertIn('Liebes Tagebuch, meine Bewohner',starts)
