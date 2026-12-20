"""Read the panel's optional household settings outside the static web root."""
import json
import re
from pathlib import Path

FIELDS = set("""
temperatures speakers areas favorite extendForecast ac_devices ac_sensors roomSensors
ventilation sonosFavorites onlineSpeakers volumeLimits musicPlayers likedPlaylist
nativeSpotify speakerActivities gateOpenSeconds childRooms queuePlayers lighting roomAliases
""".split())


def load_profile(path: Path):
    try:
        profile = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    if not isinstance(profile, dict):
        raise ValueError("Invalid household profile")
    rooms = profile.get("childRooms", {})
    players = profile.get("queuePlayers", [])
    if not isinstance(rooms, dict) or not all(
        key.strip() and isinstance(value, str) and re.fullmatch(r"climate\.[a-z0-9_]+", value)
        for key, value in rooms.items()
    ):
        raise ValueError("Invalid childRooms")
    if not isinstance(players, list) or not all(
        isinstance(value, str) and re.fullmatch(r"media_player\.[a-z0-9_]+", value)
        for value in players
    ):
        raise ValueError("Invalid queuePlayers")
    for key in ("lighting", "roomAliases"):
        if not isinstance(profile.get(key, {}), dict):
            raise ValueError(f"Invalid {key}")
    activities = profile.get("speakerActivities", {})
    if not isinstance(activities, dict) or not all(
        re.fullmatch(r"media_player\.[a-z0-9_]+", key) and isinstance(value, str) and value.strip()
        for key, value in activities.items()
    ):
        raise ValueError("Invalid speakerActivities")
    if "nativeSpotify" in profile:
        mapping = profile["nativeSpotify"]
        if not (isinstance(mapping, dict) and set(mapping) == {"username", "serial"}
                and isinstance(mapping["username"], str) and mapping["username"].strip()
                and type(mapping["serial"]) is int and mapping["serial"] > 0):
            raise ValueError("Invalid nativeSpotify")
    return {key: value for key, value in profile.items() if key in FIELDS}
