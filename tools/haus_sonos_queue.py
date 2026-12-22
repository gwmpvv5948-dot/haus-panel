"""HA shell_command helper. Read queue state, small artwork batches or move one item."""
import base64
import io
import ipaddress
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

import requests
from PIL import Image
from soco import SoCo

PROFILE = Path("/config/haus-panel-private.json")


def player(room):
    players = json.loads(PROFILE.read_text()).get("queuePlayers", [])
    if not isinstance(players, list) or not 0 <= room < len(players):
        raise ValueError("room")
    def registry(kind):
        path = Path("/config/.storage/core." + kind + "_registry")
        return json.loads(path.read_text())["data"]
    entity = next(e for e in registry("entity")["entities"] if e["entity_id"] ==
                  players[room] and e["platform"] == "sonos" and not e["disabled_by"])
    device = next(d for d in registry("device")["devices"] if d["id"] == entity["device_id"])
    url = urlparse(device["configuration_url"])
    if device["manufacturer"] != "Sonos" or url.port != 1400 or not ipaddress.ip_address(url.hostname).is_private:
        raise ValueError("device")
    return SoCo(url.hostname)


def thumb(ip, track):
    path = getattr(track, "album_art_uri", "") or ""
    if not path.startswith("/getaa?"):
        return None
    try:
        with requests.get(f"http://{ip}:1400{path}", timeout=3, stream=True, allow_redirects=False) as resp:
            if resp.status_code != 200:
                return None
            raw = resp.raw.read(2_000_000)
        with Image.open(io.BytesIO(raw)) as im:
            if im.width * im.height > 16_000_000:
                return None
            im.thumbnail((88, 88))
            buf = io.BytesIO()
            im.convert("RGB").save(buf, "JPEG", quality=78)
            return base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return None


def command(speaker, mode, start, shift, version, current):
    if mode == 1 and start >= 0:
        tracks = speaker.get_queue(start=start, max_items=8)
        if int(tracks.update_id) != version:
            return {"stale": True}
        with ThreadPoolExecutor(max_workers=2) as pool:
            return {"images": list(pool.map(lambda t: thumb(speaker.ip_address, t), tracks))}
    if mode not in (0, 2, 3, 4):
        raise ValueError("mode")
    queue = speaker.get_queue(max_items=0 if mode == 0 else 1)
    pos = int(speaker.get_current_track_info()["playlist_position"])
    if mode == 0:
        return {"version": int(queue.update_id), "current": pos, "rows": [
            {"media_title": getattr(t, "title", ""), "media_artist": getattr(t, "creator", ""),
             "media_content_id": t.get_uri()} for t in queue]}
    if mode == 4:
        # Keep the playing item in place. Never stop or restart the transport.
        if pos < 1 or current != pos or int(queue.update_id) != version or pos > queue.total_matches:
            return {"stale": True}
        if queue.total_matches > pos:
            version = speaker.remove_range_from_queue(pos, queue.total_matches - pos, update_id=version)
        if pos > 1:
            remaining = speaker.get_queue(max_items=1)
            if (int(remaining.update_id) != version or remaining.total_matches != pos or
                    int(speaker.get_current_track_info()["playlist_position"]) != pos):
                return {"stale": True}
            speaker.remove_range_from_queue(0, pos - 1, update_id=int(remaining.update_id))
        return {"trimmed": True}
    if mode == 3:
        if (pos < 1 or current != pos or int(queue.update_id) != version or
                not pos <= start < queue.total_matches):
            return {"stale": True}
        speaker.remove_range_from_queue(start, 1, update_id=version)
        return {"removed": True}
    dest = start + shift
    if (pos < 1 or current != pos or int(queue.update_id) != version or
            shift == 0 or min(start, dest) < pos or max(start, dest) >= queue.total_matches):
        return {"stale": True}
    # Sonos uses one-based positions before removal. Preserve the update guard.
    speaker.avTransport.ReorderTracksInQueue([
        ("InstanceID", 0), ("StartingIndex", start + 1), ("NumberOfTracks", 1),
        ("InsertBefore", dest + 1 + int(shift > 0)), ("UpdateID", version)])
    return {"moved": True}


if __name__ == "__main__":
    room, *args = map(int, sys.argv[1:])
    print(json.dumps(command(player(room), *args)))
