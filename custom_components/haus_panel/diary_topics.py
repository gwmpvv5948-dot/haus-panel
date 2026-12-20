"""Optional local observations. Only the selected qualitative theme enters the prompt."""
from datetime import timedelta

DOMAINS = {
    "birthday": "input_text", "child_light": "light",
    "kitchen": "light", "garden": "light", "garage_night": "binary_sensor",
    "window": "binary_sensor", "attic": "sensor", "car_charge": "sensor",
    "batteries": "sensor", "speaker": "media_player", "pv_day": "sensor",
}

TOPICS = {
    "birthday": ("Im Haushalt ist heute Geburtstag. Keine Namen oder Altersangaben.",
                 "feiern heute Geburtstag. Ich kriege bei jedem Update wenigstens eine Liste der Verbesserungen."),
    "festive_music": ("Heute lief Weihnachtsmusik.",
                      "haben Weihnachtsmusik aufgelegt. Ich prüfe gerade, ob meine Klingel auch auf stumm geht."),
    "long_light": ("Im Kinderzimmer brannte lange Licht. Keine Rückschlüsse auf Personen oder Tätigkeiten.",
                   "haben dem Kinderzimmer eine eigene Sonne spendiert. Ich warte auf die erste Sonnenfinsternis."),
    "long_music": ("Heute lief über Stunden Musik.",
                   "haben stundenlang Musik gehört. Ich werde demnächst als Veranstaltungsort besteuert."),
    "playback": ("Heute lief Musik.", "haben Musik gehört. Ich hätte gern eine Gage für meine Akustik."),
    "new_year": ("Heute ist Neujahr.", "haben neue Vorsätze. Ich gebe ihnen bis zum Frühstück."),
    "breath": ("Nach hoher CO₂-Konzentration sank sie am selben Sensor deutlich. Ursache unbekannt.",
               "wohnen wieder in besserer Luft. Ich hatte schon angefangen, mir Kiemen zu googeln."),
    "frost": ("Nach einer frostfreien Messwoche wurde es draußen wieder frostig.",
              "haben nach einer frostfreien Woche wieder Frost bekommen. Ich hatte meine Dachmütze schon eingemottet."),
    "summer": ("Nach einer kühleren Messwoche wurden draußen wieder mindestens dreißig Grad gemessen.",
               "kriegen nach einer kühleren Woche endlich Hitze. Ich bin jetzt offiziell ein Backofen mit Briefkasten."),
    "early": ("Früh am Morgen brannte Küchenlicht. Kein Beleg für Kaffee oder Personen.",
              "haben dem Küchenlicht die Frühschicht verpasst. Ich hätte gern einen Betriebsrat."),
    "garage": ("Nachts war die Garagentorwarnung aktiv. Keine Aussage über den jetzigen Zustand.",
               "hatten nachts eine Garagentorwarnung. Ich bestelle mir jetzt Hausschuhe fürs Erdgeschoss."),
    "rain_window": ("Bei Regen war ein Fenster länger offen.",
                    "haben ein Fenster bei Regen offen gelassen. Ich wusste gar nicht, dass ich auch von innen wetterfest sein soll."),
    "attic": ("Unterm Dach wurde es heiß.",
              "besitzen jetzt eine Sauna unterm Dach. Ich erfahre so was natürlich immer als Letzter."),
    "car": ("Der Autoakku hatte wenig Ladung. Kein Standort bekannt.",
            "haben ein Auto mit ziemlich leerem Akku. Ich würde ja ein Verlängerungskabel häkeln, aber mir fehlen die Daumen."),
    "battery": ("Eine Sensorbatterie war fast leer.",
                "haben einen Sensor mit fast leerer Batterie. Ich soll wohl demnächst die Messwerte würfeln."),
    "storm": ("Es gab kräftigen Wind.",
              "nennen das Wind. Ich nenne es einen unangekündigten Belastungstest für meine Frisur."),
    "snow": ("Es wurde Schneefall gemeldet.",
             "kriegen Schnee und ich die weiße Mütze. Natürlich wieder Einheitsgröße."),
    "dream": ("Nach langem nächtlichem Gartenlicht träume ich ausdrücklich von einem Leben als Leuchtturm.",
              "hatten nachts lange Licht im Garten. Ich hab geträumt, ich wäre ein Leuchtturm, aber selbst im Traum kam nur eine Motte."),
    "anniversary": ("Heute ist mein Einzugsjubiläum.",
                    "dürfen heute mein Einzugsjubiläum feiern. Ich nehme Glückwünsche und frisch geputzte Fenster entgegen."),
    "christmas": ("Heute ist Weihnachten.",
                  "feiern Weihnachten. Ich stehe seit Monaten hier rum und der Baum bekommt die ganze Aufmerksamkeit."),
    "newyear": ("Heute ist Silvester.",
                "zählen heute rückwärts. Ich hoffe, bei null kommt kein Werksreset."),
    "ritual": ("Diese Woche brannte wiederholt früh Küchenlicht.",
               "haben diese Woche öfter früh das Küchenlicht angemacht. Ich halte Ausschlafen trotzdem für ein tragfähiges Konzept."),
    "music_week": ("An mehreren Tagen dieser Woche lief Musik.",
                   "haben diese Woche an mehreren Tagen Musik gehört. Ich beantrage jetzt Künstlergarderoben für die Lautsprecher."),
}


ADVENT = ("ersten", "zweiten", "dritten", "vierten")
for number, ordinal in enumerate(ADVENT, 1):
    TOPICS[f"advent{number}"] = (
        f"Heute ist der {ordinal[:-1]} Advent.",
        f"haben heute den {ordinal} Advent. Ich hoffe, für meine Festbeleuchtung gibt es Feiertagszuschlag.")


def occasions(today, birthday=False):
    keys = ["birthday"] if birthday else []
    eve = today.replace(month=12, day=24)
    fourth = eve - timedelta(days=(eve.weekday()+1) % 7)
    if today.weekday() == 6 and 0 <= (fourth-today).days <= 21:
        keys.append(f"advent{4-(fourth-today).days//7}")
    if (today.month, today.day) == (1, 1):
        keys.append("new_year")
    return keys


def sample(log, now, sources, read, weather, co2_peaks=None):
    slot = int(now.timestamp() // 300)
    if log.get("topic_slot") == slot:
        return
    log["topic_slot"] = slot
    day = log["days"][now.date().isoformat()]

    def rows(key):
        for entity in sources.get(key, ()):
            row = read(entity)
            if row and row.state not in ("unknown", "unavailable"):
                yield row

    def active(key, seconds=0):
        return any(r.state == "on" and now.timestamp() - r.last_changed.timestamp() >= seconds
                   for r in rows(key))

    def within(key, unit, low, high):
        for row in rows(key):
            try:
                if row.attributes.get("unit_of_measurement") == unit and low <= float(row.state) <= high:
                    return True
            except (TypeError, ValueError):
                continue
        return False

    flags = day.setdefault("observations", [])
    def mark(key, condition):
        if condition and key not in flags:
            flags.append(key)

    # Keep per-sensor peaks in memory only. Never compare different rooms.
    if co2_peaks is not None:
        if co2_peaks.get("date") != now.date():
            co2_peaks.clear()
            co2_peaks["date"] = now.date()
        for row in rows("co2"):
            try:
                ppm = float(row.state)
            except (TypeError, ValueError):
                continue
            if row.attributes.get("unit_of_measurement") != "ppm" or not 250 <= ppm <= 50000:
                continue
            if ppm >= 2000:
                co2_peaks[row.entity_id] = True
            mark("breath", ppm <= 1000 and row.entity_id in co2_peaks)

    mark("early", 4 <= now.hour < 6 and active("kitchen"))
    mark("garage", now.hour < 6 and active("garage_night"))
    mark("dream", 1 <= now.hour < 6 and active("garden", 3600))
    mark("attic", within("attic", "°C", 29, 65))
    mark("car", within("car_charge", "%", 0, 15))
    mark("battery", within("batteries", "%", 0, 10))
    if weather and weather.state not in ("unknown", "unavailable"):
        mark("snow", weather.state in ("snowy", "snowy-rainy"))
        mark("rain_window", weather.state in ("rainy", "pouring", "lightning-rainy")
             and active("window", 7200))
        try:
            mark("storm", weather.attributes.get("wind_speed_unit") == "km/h"
                 and 62 <= float(weather.attributes.get("wind_speed")) <= 400)
        except (ValueError, TypeError):
            pass


def select_topic(log, today):
    days = log["days"]
    day = days[today.isoformat()]
    previous = [days.get((today - timedelta(days=i)).isoformat(), {}) for i in range(1, 7)]
    if log["born"] < today.isoformat() and log["born"][5:] == today.isoformat()[5:]:
        return "anniversary"
    if today.month == 12 and today.day == 31:
        return "newyear"
    recent = {d.get("topic") for d in previous}
    flags = day.get("observations", [])
    if today.month == 12 and 24 <= today.day <= 26 and "christmas" not in recent:
        return "christmas"
    candidates = ["snow", "storm", "rain_window", "garage", "dream", "battery", "car", "attic", "breath"]
    for key in candidates:
        if key in flags and key not in recent:
            return key
    if today.weekday() == 6:
        week = [day, *previous]
        if sum("early" in d.get("observations", []) for d in week) >= 3:
            return "ritual"
        if sum(bool(d.get("music")) for d in week) >= 3:
            return "music_week"
    if "early" in flags and "early" not in recent:
        return "early"
    return None

def weather_turn(days, today, stats):
    current = stats.get("outside")
    week = [days.get((today - timedelta(days=i)).isoformat(), {}).get("stats", {}).get("outside")
            for i in range(1, 8)]
    if not current or not all(week):
        return None
    if current[0] < 0 and all(pair[0] >= 0 for pair in week):
        return "frost"
    if current[1] >= 30 and all(pair[1] < 30 for pair in week):
        return "summer"
    return None
