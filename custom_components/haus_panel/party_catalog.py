"""Ephemeral track-only requests for a single active Music Assistant party."""
import asyncio
import re
import secrets
from time import monotonic

from aiohttp import web
from homeassistant.components.http import HomeAssistantView, KEY_HASS_USER


def reply(data, status=200):
    return web.json_response(data, status=status, headers={"Cache-Control": "no-store"})


class Catalog:
    def __init__(self, hass):
        self.hass = hass
        self.session = None
        self.lock = asyncio.Lock()

    def mass(self, entry_id):
        entry = self.hass.config_entries.async_get_entry(entry_id)
        if not entry or entry.domain != "music_assistant":
            raise ValueError
        return entry.runtime_data.mass

    async def current(self, mass, s):
        if self.session is not s or monotonic() >= s["end"]:
            return False
        owner = await self.hass.auth.async_get_user(s["owner"])
        return bool(owner and owner.is_active and owner.is_admin
                    and await mass.send_command("party/player") == s["player"]
                    and await mass.send_command("party/url") == s["url"]
                    and self.session is s)

    async def open(self, body, owner):
        from music_assistant_client.helpers import LinkedUser, AuthProviderType
        if body.get("stop"):
            self.session = None
            return reply({})
        provider = body["provider"]
        if not re.fullmatch(r"spotify--[a-zA-Z0-9_-]+", provider):
            raise ValueError
        mass = self.mass(body["entry"])
        config = await mass.send_command("party/config")
        url = await mass.send_command("party/url")
        player = await mass.send_command("party/player")
        if not url or not player or player != body["player"] or not config["enable_add_queue"] or config["mode"] != "venue":
            raise ValueError
        s = self.session
        if not s or s["url"] != url or s["player"] != player or s["owner"] != owner or s["provider"] != provider or monotonic() >= s["end"]:
            self.session = s = dict(key=secrets.token_urlsafe(32), end=monotonic()+8*3600,
                owner=owner, entry=body["entry"], provider=provider, player=player, url=url,
                user=LinkedUser(provider=AuthProviderType.HOME_ASSISTANT,user_id=owner,required=True),
                hits={}, guests={}, requested=set(), next_request=0)
        return reply({"key":s["key"]})

    async def lineup(self, mass, s, body, ip):
        now = monotonic()
        if ip not in s["guests"] and len(s["guests"]) >= 256:
            return reply({},429)
        guest = s["guests"].setdefault(ip, {"next":0})
        if guest.get("poll",0) > now and "boost" not in body:
            return reply({},429)
        guest["poll"]=now+0.8
        if not await self.current(mass,s):
            return reply({},403)
        target=s["player"]
        cfg=await mass.send_command("party/config")
        if cfg.get("mode")!="venue":
            return reply({},403)
        q=await mass.send_command("player_queues/get",queue_id=target)
        if not q or q.get("queue_id")!=target:
            return reply({},409)
        index=q.get("current_index")
        active=index is not None and q.get("state") in ("playing","paused","buffering")
        start=(index+1) if index is not None else 0
        locked=max([start-1]+[q[k] for k in ("index_in_buffer","last_locked_index") if isinstance(q.get(k),int)])
        page=body.get("page",0)
        if type(page) is not int or page<0 or page>10000:
            return reply({},400)
        offset=start+page*40
        rows=await mass.send_command("player_queues/items",queue_id=target,offset=offset,limit=41)
        if not await self.current(mass,s):
            return reply({},403)
        def label(row):
            track=row.get("media_item") or {}
            return {"title":track.get("name") or row.get("name") or "Titel",
                    "artist":", ".join(a["name"] for a in track.get("artists") or [] if a.get("name"))}
        enabled=bool(cfg.get("enable_boost")) and q.get("state")=="playing"
        limit=max(1,min(10,int(cfg.get("boost_limit",1))))
        interval=max(5,int(cfg.get("boost_refill_minutes",20)))*60
        until=max(now,guest.get("boost_until",now))+interval
        wait=max(0,int(until-now-limit*interval+.999)) if cfg.get("enable_rate_limiting",True) else 0
        upcoming=[]
        for i,row in enumerate(rows[:40]):
            boosted=bool((row.get("extra_attributes") or {}).get("party_boosted"))
            item=row.get("queue_item_id")
            eligible=bool(enabled and item and not boosted and offset+i>locked and row.get("available",True))
            if eligible and body.get("boost")==item:
                if wait:
                    return reply({},429)
                try:
                    result=await mass.send_command("party/boost_queue_item",queue_item_id=item)
                except Exception:
                    return reply({},409)
                if not result or not result.get("success"):
                    return reply({},409)
                guest["boost_until"]=until
                guest["poll"]=0
                return reply({"boosted":True})
            upcoming.append({**label(row),"id":item if eligible else None,"boosted":boosted})
        if "boost" in body:
            return reply({},409)
        current=q.get("current_item") if active else None
        return reply({"current":label(current) if current else None,"playing":q.get("state")=="playing",
                      "upcoming":upcoming,"more":len(rows)>40,"wait":wait,"enabled":enabled})

    async def handle(self, body, ip):
        from music_assistant_models.enums import MediaType, QueueOption
        s = self.session
        key = body.get("key")
        if not s or not isinstance(key,str) or not secrets.compare_digest(key,s["key"]):
            return reply({},403)
        if body.get("queue") is True or "boost" in body:
            async with self.lock:
                return await self.lineup(self.mass(s["entry"]),s,body,ip)
        if self.lock.locked() or monotonic() < s["next_request"]:
            return reply({},429)
        async with self.lock:
            now = monotonic()
            s["next_request"] = now + .3
            mass = self.mass(s["entry"])
            if not await self.current(mass,s):
                self.session = None
                return reply({},403)
            if ip not in s["guests"] and len(s["guests"])>=256:
                return reply({},429)
            guest = s["guests"].setdefault(ip,{"next":0,"requests":[]})
            if now < guest["next"]:
                return reply({},429)
            guest["next"] = now + 1
            if "query" in body:
                q = body["query"].strip()
                if not 2 <= len(q) <= 90 or '://' in q:
                    return reply({},400)
                results = await mass.music.search(q,media_types=[MediaType.TRACK],
                    limit=12,providers=[s["provider"]],user=s["user"])
                items = []
                for song in results.tracks:
                    if song.provider not in (s["provider"],"spotify") or not re.fullmatch(r"[a-zA-Z0-9]{22}",song.item_id):
                        continue
                    ref = secrets.token_urlsafe(12)
                    s["hits"][ref]=(ip,song.item_id,now+600)
                    items.append({"id":ref,"title":song.name,"artist":", ".join(a.name for a in song.artists)})
                s["hits"]={k:v for k,v in list(s["hits"].items())[-2048:] if v[2]>now}
                if not await self.current(mass,s):
                    return reply({},403)
                return reply({"tracks":items})
            hit=s["hits"].get(body.get("request"))
            if not hit or hit[0]!=ip or hit[2]<now or hit[1] in s["requested"]:
                return reply({},409)
            cfg=await mass.send_command("party/config")
            if not cfg["enable_add_queue"] or cfg["mode"]!="venue":
                return reply({},403)
            limit=max(1,min(50,int(cfg["add_queue_limit"])))
            interval=max(60,int(cfg["add_queue_refill_minutes"])*60)
            until=max(now,guest.get("until",now))+interval
            if until>now+limit*interval:
                return reply({},429)
            if not await self.current(mass,s):
                return reply({},403)
            uri=s["provider"]+"://track/"+hit[1]
            await mass.player_queues.play_media(s["player"],uri,option=QueueOption.ADD,user=s["user"])
            guest["until"]=until
            s["requested"].add(hit[1])
            return reply({"ok":True})


class Admin(HomeAssistantView):
    url="/api/haus_panel/party_session"
    name="api:haus_panel:party_session"

    def __init__(self, catalog):
        self.catalog=catalog

    async def post(self,request):
        owner=request[KEY_HASS_USER]
        if not owner.is_admin:
            return reply({},403)
        try:
            async with asyncio.timeout(12):
                return await self.catalog.open(await request.json(),owner.id)
        except Exception:
            return reply({},503)


class Guest(HomeAssistantView):
    url="/api/haus_panel/party_tracks"
    name="api:haus_panel:party_tracks"
    requires_auth=False

    def __init__(self, catalog):
        self.catalog=catalog

    async def post(self,request):
        if request.content_type!="application/json" or not 0 < (request.content_length or 0) <= 1024:
            return reply({},400)
        try:
            async with asyncio.timeout(15):
                return await self.catalog.handle(await request.json(),request.remote)
        except Exception:
            return reply({},503)


def register(hass):
    catalog=Catalog(hass)
    hass.http.register_view(Admin(catalog))
    hass.http.register_view(Guest(catalog))
