"""Separate daily tasks for the diary and thoughts, with local fallback."""
import asyncio
from datetime import timedelta
import logging
from math import isfinite
import re

if __package__:
    from .diary_topics import TOPICS as OBSERVATIONS, occasions, select_topic, weather_turn
else:
    from diary_topics import TOPICS as OBSERVATIONS, occasions, select_topic, weather_turn

CLOUD = "ai_task.huttchen_tagebuch"
THOUGHTS = "ai_task.huttchen_gedanken"
TASK = "ai_task.huttchen_lokal"
TRAITS = dict(cuddly="verschmust", playful="verspielt", cozy="gemütlich",
              curious="neugierig", musical="musikalisch", sunny="sonnenverliebt")


ADJECTIVES = ("", "kleinen", "nervigen", "chaotischen", "müden", "", "faulen",
              "stinkenden", "niedlichen", "freundlichen", "", "lauten", "sportlichen")


def opening(now):
    adjective = ADJECTIVES[now.date().toordinal() % len(ADJECTIVES)]
    return "Liebes Tagebuch, meine " + (adjective + " " if adjective else "") + "Bewohner"


def evening_note(day, now):
    start = opening(now)
    if daily_highlight(day):
        return with_highlight("", day, now)
    if day.get("stress"):
        return start + " haben ein gestresstes Haus. Mein Dach braucht heute Urlaub!"
    if day.get("music"):
        return start + " sollten meine Tanzschritte sehen. Bei der Musik wackelt sogar mein Fundament!"
    if day.get("rain"):
        return start + " hatten heute ein Dach über dem Kopf. Ich hatte Regen."
    return start + " wohnen in meinem Lieblingshaus. Gut, ich bin befangen."


# Only curated qualitative observations enter the cloud prompt.
HIGHLIGHTS = {
    **OBSERVATIONS,
    "cozy": ("Draußen Frost, drinnen blieb es warm. Sei selbstgefällig.",
             "nennen das draußen Winter. Ich nenne es meine jährliche Glanzvorstellung als Thermoskanne."),
    "shade": ("Draußen heiß, innen blieb es angenehm kühl.",
              "wohnen in einer ziemlich großen Kühlbox. Ich hätte gern wenigstens einen Eiswürfel als Gehalt."),
    "surplus": ("Der erfasste Solarertrag übertraf den bisherigen Tagesverbrauch.",
                "haben weniger Strom verbraucht, als ich gemacht habe. Ich erwarte Applaus vom Stromzähler."),
    "rain_dance": ("Heute gab es Regen und Musik, nicht zwingend gleichzeitig.",
                   "hatten Musik und ich hatte Regen auf dem Dach. Wer hier den besseren Rhythmus hat, ist ja wohl klar."),
    "rainbow": ("Sonne und Regen am selben Tag. Kein Regenbogen belegt.",
                "hatten Sonne und Regen. Ich warte immer noch auf den vertraglich zugesicherten Regenbogen."),
    "concert": ("Heute wurde häufig Musik beobachtet.",
                "haben mich offenbar zur Konzerthalle befördert. Ich warte noch auf meinen Anteil an den Eintrittsgeldern."),
    "peak_w": ("Sehr hohe Stromspitze. Spotte über Geld und den Stromzähler.",
               "haben wohl zu viel Geld. Mein Stromzähler hat gerade Trinkgeld bekommen."),
    "co2": ("Die Luft war zeitweise sehr stickig.",
            "hätten die Luft in Scheiben verkaufen können. Ich hätte die Kruste genommen."),
    "cold": ("Draußen gab es Frost.", "haben es gut. Ich stand mit nackten Ziegeln im Frost."),
    "hot": ("Draußen war es sehr heiß.", "wohnen kostenlos in meiner Sauna. Ich schwitze durchs Dach."),
    "noise": ("Es war kurz sehr laut.", "haben wohl ein Stadion gemietet. Leider bin ich das Stadion."),
    "inside": ("Drinnen war es sehr warm.", "üben für die Tropen. Ich bestelle Palmen."),
    "water": ("Ungewöhnlich hoher Wasserverbrauch.", "üben offenbar für die Arche. Ich bin aus Stein."),
    "heat": ("Ungewöhnlich viel Heizwärme.", "halten mich wohl für einen Pizzaofen."),
    "power": ("Ungewöhnlich viel Strom verbraucht.", "sammeln wohl Treuepunkte beim Stromanbieter."),
    "doors": ("Ungewöhnlich viele Türöffnungen.", "halten mich für einen Bahnhof. Wo bleibt mein Kiosk?"),
}


def daily_highlight(day):
    if "themes" in day:
        return next((k for k in day["themes"] if k in HIGHLIGHTS), None)
    if day.get("topic") in OBSERVATIONS:
        return day["topic"]
    stats = day.get("stats") or {}
    def reading(key, index=None):
        value = stats.get(key)
        if index is not None:
            if not isinstance(value, list) or len(value) != 2:
                return None
            value = value[index]
        return value if type(value) in (float, int) and isfinite(value) else None

    if (reading("peak_w") or 0) > 5000:
        return "peak_w"
    if (reading("co2", 1) or 0) >= 3000:
        return "co2"
    if (reading("outside", 0) or 0) < 0:
        return "cozy" if (reading("inside", 0) or 0) >= 20 else "cold"
    if (reading("outside", 1) or 0) >= 30:
        high = reading("inside", 1)
        return "shade" if high is not None and 18 <= high <= 24 else "hot"
    if (reading("noise", 1) or 0) >= 75:
        return "noise"
    if (reading("inside", 1) or 0) >= 28:
        return "inside"
    key = day.get("unusual_usage")
    if key in ("water", "heat", "power", "doors"):
        return key
    solar, power = day.get("solar"), reading("power")
    if type(solar) in (float, int) and isfinite(solar) and power is not None and solar > power > 0:
        return "surplus"
    if day.get("rain") and day.get("music"):
        return "rain_dance"
    if day.get("rain") and day.get("sun"):
        return "rainbow"
    if day.get("music", 0) >= 12:
        return "concert"
    return None


def prepare_themes(log, today, day, birthday=False, rewrite=False):
    """Rank fresh facts first. Never pass previous stories to the model."""
    days = log["days"]
    stats = day.get("stats") or {}
    candidates = occasions(today, birthday)
    candidates.append(select_topic(log, today))
    if stats.get("festive_music"):
        candidates.append("festive_music")
    if stats.get("music_minutes", 0) >= 120:
        candidates.append("long_music")
    if stats.get("long_light"):
        candidates.append("long_light")
    candidates.append(weather_turn(days, today, stats))
    raw = {k: v for k, v in day.items() if k not in ("themes", "topic")}
    candidates.append(daily_highlight(raw))
    candidates.extend(day.get("observations", []))
    if stats.get("music_minutes") or day.get("music"):
        candidates.append("playback")
    keys = list(dict.fromkeys(k for k in candidates if k in HIGHLIGHTS))
    if "long_music" in keys or "festive_music" in keys:
        keys = [k for k in keys if k not in ("playback", "concert")]
    if "festive_music" in keys and "long_music" in keys:
        keys.remove("long_music")
    recent = set()
    for i in range(1, 8):
        past = days.get((today-timedelta(days=i)).isoformat(), {})
        recent.add(past.get("topic"))
        recent.update(past.get("themes", []))
        if re.search(r"pfeif|pfiff", past.get("story", ""), re.I):
            recent.add("whistles")
    if rewrite:
        recent.clear()
    fresh = [k for k in keys if k not in recent]
    if not fresh:
        fresh = [k for k in keys if k in ("playback", "long_music", "long_light")]
    other_events = any(day.get(k) for k in ("stress", "music", "rain", "sun", "record", "milestone",
                                             "plays", "pets", "shoves"))
    if not keys and day.get("whistles") and "whistles" not in recent and not other_events:
        fresh = ["whistles"]
    return dict(themes=fresh[:3], topic=fresh[0] if fresh else None)


def diary_start(day, now):
    if daily_highlight(day) == "peak_w":
        return "Liebes Tagebuch, meine verschwenderischen Bewohner"
    return opening(now)


def with_highlight(text, day, now):
    key = daily_highlight(day)
    if not key:
        return text
    joke = HIGHLIGHTS[key][1]
    if day.get("stress") and ". " in joke:
        joke = joke.split(". ")[0].rstrip(".") + ". Ich brauche nach dem Stress Urlaub."
    return diary_start(day, now) + " " + joke


def addressed(text, day, now):
    if not text:
        return None
    start = diary_start(day, now)
    body = re.sub(r"^liebes tagebuch[,.! ]*", "", text, flags=re.I)
    rest = re.sub(r"^meine (?:[a-zäöüß]+ )?bewohner\b", "", body, flags=re.I)
    if re.search(r"\b(ihr|euch|euer\w*|du|dich|dein\w*|menschen)\b", rest, re.I):
        return None
    if not rest.strip() or "tagebuch" in rest.lower():
        return None
    if rest != body:
        result = start + rest
    else:
        result = start + " sollten das hier lesen. " + body
    result = brief(result, {}, limit=4)
    if re.search(r"\d", result or ""):
        return None
    return result


def context(day, mood, traits):
    facts = []
    for key in day.get("themes", []):
        if key in HIGHLIGHTS:
            facts.append(HIGHLIGHTS[key][0])
            if key == "festive_music":
                if day.get("stats", {}).get("festive_multi"):
                    facts.append("Weihnachtsmusik lief auf mehreren Lautsprechern.")
                if day.get("stats", {}).get("music_minutes", 0) >= 120:
                    facts.append("Musik insgesamt lief stundenlang, nicht zwingend nur Weihnachtsmusik.")
    if day.get("stress"):
        facts.append("Ich hatte einen stressigen Tag.")
    if day.get("milestone") == 1:
        facts.append("Ich bin heute eingezogen.")
    for key, event in (("music", "Ich hörte Musik."), ("sun", "Die Sonne schien."),
                       ("rain", "Es regnete."), ("whistles", "Ich habe gepfiffen."),
                       ("plays", "Ich habe gespielt."), ("record", "Neuer Solarrekord!")):
        if key == "whistles" and ("themes" in day and "whistles" not in day["themes"]):
            continue
        if key == "music" and "themes" in day:
            continue
        if day.get(key):
            facts.append(event)
    trait = max(TRAITS, key=lambda k: traits.get(k, 0))
    nature = TRAITS[trait] if traits.get(trait) else "freundlich"
    if not facts:
        facts.append(f"Ich fühle mich {mood.lower()}.")
    return facts, nature


ATTITUDE = (
    "Du willst eigentlich nur deine Ruhe. Leider wohnen hier Leute. "
    "Du bist wortkarg, leicht mürrisch und auf alles gefasst, besonders aufs Schlimmste. "
    "Ertrage den ganz normalen Wahnsinn mit trockenem Fatalismus. Du selbst findest das kein bisschen komisch. "
    "Sag lieber zu wenig als zu viel. Keine Kuschelpointe, kein Dauerjammern. "
)


DIARY_VOICE = (
    "Inspiration ist die KiKA-Figur Bernd das Brot. Du bleibst Hüttchen. "
    "Kein Figurenname, keine Brot- oder Backwitze. Dein größtes Glück wäre gepflegte Langeweile. "
    "Selbst die Aussicht auf Ruhe hat für dich meist einen Haken. Sag ihn völlig ernst. "
)


def request(day, mood, traits):
    facts, nature = context(day, mood, traits)

    def sentence(fact):
        prompt = (ATTITUDE + DIARY_VOICE + "Du bist Hüttchen, ein kleines lebendiges Haus. "
                  "Schreibe einen kurzen frechen deutschen Tagebuchsatz in Ich-Form mit bissigem Sarkasmus. "
                  "Schreib wie beim Plaudern am Küchentisch. Ein trockener Seitenhieb mit einfachen Worten, ohne Amtsdeutsch oder Worterfindungen. "
                  "Keine Anrede, keine direkte Leseransprache. Keine weiteren Ereignisse, keine Namen, keine erfundenen Details. "
                  f"Dein Charakter: {nature}. Stimmung: {mood}. "
                  "Dein Satz handelt nur davon: " + fact)
        return dict(entity_id=TASK, task_name="Hüttchens Tagebuch", instructions=prompt,
                    structure={"eintrag": {"description": "Ein kurzer deutscher Satz in Ich-Form über dieses Erlebnis: " + fact,
                                           "required": True, "selector": {"text": {}}}})
    return [sentence(facts[0]), sentence(facts[1] if len(facts)>1 else
            f"Ich fühle mich {mood.lower()}.")]


def extract(response, payload=None):
    data = response.get("data") if isinstance(response, dict) else None
    raw = data.get("eintrag") if isinstance(data, dict) else None
    if not isinstance(raw, str):
        return None
    thought = data.get("gedanke")
    if isinstance(thought, str) and thought.strip() and thought.strip() != raw.strip():
        raw += " " + thought
    text = " ".join(raw.split())
    if payload:
        fact = payload["instructions"].split("Dein Satz handelt nur davon: ")[-1]
        if re.search(r"gestern|morgen|vorgestern|letzte Woche", text, re.I):
            return None
        if re.findall(r"\d+", text) != re.findall(r"\d+", fact):
            return None
        for word in ("gestreichelt", "eingezogen", "umgeschubst", "gepfiffen"):
            if (word in fact) != (word in text.lower()):
                return None
    if 15 <= len(text) <= 240 and not re.search(r"[<>{}]|https?://", text) and re.search(
            r"\b(ich|mir|mich|mein\w*|wir)\b", text, re.I):
        return text
    return None


GROUPS = (
    ("Frech und sarkastisch", 15),
    ("Persönlicher Rückblick mit gestern", 10),
    ("Albern und absurd", 10),
    ("Heimlich liebevoll und verschmust", 5),
    ("Bedürfnis oder Wunsch", 5),
    ("Witz über meine Bewohner", 5),
)
JOKE_TIPS = ("Ernährung oder Fitness", "Geld oder Sparen", "Haushalt oder Arbeit")
TOPICS = tuple(
    f"Albern und absurd: absichtlich unsinniger Tipp zu {JOKE_TIPS[i]}"
    if name == "Albern und absurd" and i < len(JOKE_TIPS) else f"{name}, Variante {i+1}"
    for name, count in GROUPS for i in range(count)
)


def cloud_request(day, mood, traits, start="Liebes Tagebuch, meine Bewohner", *, story_only=False):
    facts, nature = context(day, mood, traits)
    highlight = daily_highlight(day)
    if highlight == "peak_w":
        start = "Liebes Tagebuch, meine verschwenderischen Bewohner"
    prompt = (
        ATTITUDE + DIARY_VOICE + "Du bist Hüttchen, ein kleines Haus. Erzähl beiläufig, frech und sarkastisch, "
        "wie beim Plaudern am Küchentisch. Benutz kurze, ganz normale Wörter. Ich hab und ich glaub sind erlaubt. "
        "Im ersten Satz erzählst du ganz beiläufig, was heute los war. Im zweiten kommt dir dazu ein "
        "überraschender Gedanke. Ein trockener Seitenhieb, den du selbst völlig logisch findest. "
        "Zieh eine absurde, aber für dich völlig logische Schlussfolgerung. Der zweite Satz darf sehr kurz sein. "
        "Sechs Stilbeispiele für den Tagebucheintrag. Sie zeigen nur den Ton und sind keine Tagesdaten. "
        "„Liebes Tagebuch, meine Bewohner haben am vierten Advent stundenlang Weihnachtsmusik in drei Räumen gespielt. "
        "Ich verstehe jetzt, warum der Weihnachtsmann nur einmal im Jahr vorbeikommt.“ "
        "„Liebes Tagebuch, meine Bewohner wünschen sich zu Weihnachten ein gemütliches Zuhause. "
        "Ich wünsche mir zu Weihnachten eine Ferienwohnung. Für meine Bewohner.“ "
        "„Liebes Tagebuch, meine Bewohner haben heute die vierte Kerze angezündet. "
        "Noch eine mehr und ich hätte langsam Fragen an meinen Rauchmelder.“ "
        "„Liebes Tagebuch, meine Bewohner freuen sich auf die Feiertage. Alle zu Hause. Den ganzen Tag. Ich nicht.“ "
        "„Liebes Tagebuch, meine Bewohner waren heute besonders laut. Ich wollte in ein ruhiges Haus ziehen. "
        "Ich bin das Haus. Mist.“ "
        "„Liebes Tagebuch, meine Bewohner haben mir heute endlich meine Ruhe gelassen. "
        "Ich hätte stundenlang Raufasertapete anstarren können. Die hängt an mir.“ "
        "Nutze nur Ereignisse, die durch die Tagesdaten belegt sind. Erfinde eigene Pointen. "
        "Greif konkrete Dinge auf. Mach aus Ruhe, Stille oder Besinnlichkeit keine handelnden Figuren. "
        "Du kannst den letzten Gedanken auch in einem knappen dritten Satz umdrehen. "
        "Keine erfundenen Wortungetüme, kein Amtsdeutsch, keine Titel oder Machtansprüche, kein Semikolon, "
        "kein versöhnlicher Nachsatz. Lass die Stimmung durchklingen, ohne sie zu benennen. Hör nach dem Witz auf. "
        "Schreib auf Deutsch in Ich-Form, zwei bis vier kurze Sätze mit insgesamt höchstens 35 Wörtern. "
        f"Beginne exakt mit „{start}“ und setze den Satz mit einem Verb fort. "
        "Sprich über die Bewohner in der dritten Person. Wähle eine Begebenheit und drehe sie "
        "zur Pointe. Keine Statistik, Ziffern, Messwerte, Aufzählungen oder erfundenen Ereignisse. "
        "Keine Namen, konkreten Geräte oder Behauptungen über die Ursache eines Messwerts. "
        f"Charakter: {nature}. Stimmung: {mood}. Belegt ist: " + " ".join(facts))
    # Keep ordinary interactions out of the story and never send individual counts.
    rough = day.get("shoves", 0) >= 5
    cuddly = day.get("pets", 0) >= 10
    if rough or cuddly:
        aside = ("ein Wechselbad zwischen Krawall und Zuneigung" if rough and cuddly else
                 "ungewöhnlich viel Geschubse" if rough else "ungewöhnlich viel Zuwendung")
        prompt += (f" Besonderheit: {aside}. Nur beiläufig in höchstens einem kurzen Nebensatz "
                   "aufgreifen, wenn es zur Pointe passt. Keine einzelnen Handlungen aufzählen.")
    if day.get("stress"):
        prompt += " Lass den stressigen Tag im Ton spüren. Du darfst genervt sein."
    if highlight and not (story_only and len(day.get("themes", [])) > 1):
        prompt += " Hauptthema im Tagebuch: " + HIGHLIGHTS[highlight][0]
    if day.get("themes"):
        prompt += (" Nimm nur dann eine zweite Beobachtung dazu, wenn sie den Witz besser macht. "
                   "Erfinde keinen Zusammenhang und unterstelle niemandem eine Tätigkeit.")
    if story_only and len(day.get("themes", [])) > 1:
        prompt += " Nutze die Auswahl der Tagesereignisse. Lass in mindestens zwei Entwürfen die konkreten Beobachtungen zusammenkommen."
    if story_only:
        prompt += (" Dies ist eine Neufassung. Die Themen dürfen bleiben. Finde für jeden Entwurf eine "
                   "neue Pointe. Keine Wiederholung der bisherigen Formulierung.")
    prompt += (
        " Schreib fünf vollständige Tagebucheinträge zum heutigen Tag. Die Regeln gelten für jeden einzeln. "
        "Jeder braucht eine eigene Witzidee, keine fünf Umschreibungen. Variiere Blickwinkel und Schluss. "
        "In zwei Entwürfen treib die mürrische Gelassenheit auf die Spitze. "
        "In höchstens einem davon darf ein knappes „Mist.“ oder „Doppelmist.“ die Pointe abrunden. "
        "Bei den anderen drei zeig deine übrigen Charakterzüge. Bevorzuge bei Gleichstand den trockeneren Witz. "
        "Vergleiche danach alle fünf. Welchen würde man sofort am Küchentisch weitererzählen? "
        "Am besten ist die überraschendste Pointe, die sofort einleuchtet und wie gesprochen klingt. "
        "Sortiere unlogische Bilder, bloße Wortspiele und gestelzte Sätze nach hinten. "
        "Gib nur im Feld rangfolge die Nummern aller fünf vom lustigsten zum schwächsten an, ohne Begründung.")
    def field(description):
        return {"description": description, "required": True, "selector": {"text": {}}}
    structure = {f"eintrag{i}": field(f"Entwurf {i}: vollständiger Eintrag mit eigener Pointe, ohne Nummer.")
                 for i in range(1, 6)}
    structure["rangfolge"] = field("Alle fünf Entwurfsnummern von 1 bis 5, beste zuerst, durch Kommas getrennt.")
    return dict(entity_id=CLOUD, task_name="Hüttchens Tagebuch", instructions=prompt,
                structure=structure)


def thought_request(day, mood, traits):
    facts, nature = context(day, mood, traits)
    prompt = (ATTITUDE + "Du bist Hüttchen, ein kleines Haus mit trockenem Humor. "
              "Schreib auf Deutsch in Ich-Form, knapp und alltagssprachlich. Keine Namen oder erfundenen Ereignisse. "
              f"Charakter: {nature}. Stimmung: {mood}. Belegt ist: " + " ".join(facts)
              + f" Schreibe {len(TOPICS)} unterschiedliche, eigenständige Gedanken für morgen. "
            "Je 3 bis 8 Wörter, höchstens 54 Zeichen. Keine Nummerierung, Ziffern oder Messwerte. "
            "Variiere Satzanfänge, Bilder und Pointen. Keine Kalendersprüche. "
            "Bei den drei absichtlich unsinnigen Tipps spielst du einen selbsternannten Experten. "
            "Verwende offensichtliche Wortwitze oder absurde Logik, etwa ein Keks pro Hand als "
            "ausgewogene Ernährung. Erfinde neue Pointen. Keine echten medizinischen oder finanziellen "
            "Empfehlungen, keine Heilversprechen oder gefährlichen Handlungen. "
            "Für die zehn Rückblicke verwende gestern und ausschließlich belegte Erlebnisse oder "
            "deine Stimmung. Bei wenig Stoff variiere deine Reaktion, erfinde keine Ereignisse. "
            "Keine Behauptungen über aktuelle Geräte, Personen oder das Wetter.")
    structure = {f"gedanke{i}": {"description": topic, "required": True, "selector": {"text": {}}}
                 for i, topic in enumerate(TOPICS, 1)}
    return dict(entity_id=THOUGHTS, task_name="Hüttchens Gedanken", instructions=prompt, structure=structure)


def thought_batch(response):
    data = response.get("data") if isinstance(response, dict) else None
    result = []
    if isinstance(data, dict):
        for i in range(1, len(TOPICS) + 1):
            raw = data.get(f"gedanke{i}")
            if not isinstance(raw, str):
                continue
            text = " ".join(raw.split())
            if (4 <= len(text) <= 64 and len(text.split()) <= 10
                    and not re.search(r"[<>{}]|https?://", text, re.I) and text not in result):
                result.append(text)
    return result


def punchline(value):
    last = re.split(r"(?<=[.!?])\s+", value.strip())[-1]
    return " ".join(re.findall(r"\w+", last.casefold()))


def previous_punchlines(day):
    lines = [*day.get("past_punchlines", [])]
    for entry in [day.get("story"), *day.get("alternatives", [])]:
        if entry:
            lines.append(punchline(entry))
    return list(dict.fromkeys(lines))


def ranked_entries(response, day, now):
    """Keep distinct, valid entries in the model's order. Never guess the winner."""
    data = response.get("data") if isinstance(response, dict) else None
    if not isinstance(data, dict):
        return []
    order = re.findall(r"[0-9]+", str(data.get("rangfolge", "")))
    if sorted(order) != list("12345"):
        return []

    seen = set(previous_punchlines(day))
    entries = []
    for number in order:
        raw = data.get("eintrag" + number)
        if not isinstance(raw, str):
            continue
        text = " ".join(raw.split())
        if not 15 <= len(text) <= 350 or re.search(r"[<>{}]|https?://", text, re.I):
            continue
        if not re.search(r"\b(ich|mir|mich|mein\w*)\b", text, re.I):
            continue
        entry = addressed(text, day, now)
        if not entry or punchline(entry) != punchline(text) or punchline(entry) in seen:
            continue
        seen.add(punchline(entry))
        entries.append(entry)
    return entries


def due(day, now, *, manual=False):
    if (not manual and now.hour < 21) or day.get("provider"):
        return False
    # Today's legacy Ollama story remains available until its replacement succeeds.
    if not day.get("cloud_attempted"):
        return True
    return (not day.get("story") and day.get("attempts", 0) < 3
            and now.timestamp() - day.get("attempted", 0) >= 240)


def brief(text, day, *, limit=2):
    if not text:
        return None
    sentences = re.split(r"(?<=[.!?])\s+", text)
    if day.get("stress") and not re.search(r"stress|anstreng|hektisch", sentences[0], re.I):
        sentences.insert(0, "Heute war es ganz schön stressig!")
    result = []
    for line in sentences[:limit]:
        if len(" ".join(result + [line]).split()) > 35:
            break
        result.append(line)
    return " ".join(result) or None


async def compose(day, mood, traits, now, available, save, generate, *, manual=False):
    if not due(day, now, manual=manual):
        return
    story_due = not day.get("cloud_attempted") and available(CLOUD)
    thoughts_due = not day.get("thoughts_attempted") and not day.get("thoughts") and available(THOUGHTS)
    if story_due:
        day["cloud_attempted"] = now.timestamp()
    if thoughts_due:
        day["thoughts_attempted"] = now.timestamp()
    if story_due or thoughts_due:
        # Persist both reservations before dispatch, including on a restart.
        await save()

        async def submit(payload):
            try:
                return await asyncio.wait_for(generate(payload), 90)
            except Exception as err:
                logging.getLogger(__name__).warning("%s: %s", payload["task_name"], type(err).__name__)
                return None

        requests = []
        if story_due:
            requests.append(cloud_request(day, mood, traits, diary_start(day, now)))
        if thoughts_due:
            requests.append(thought_request(day, mood, traits))
        results = await asyncio.gather(*(submit(payload) for payload in requests))
        if thoughts_due:
            day["thoughts"] = thought_batch(results[-1])
        if story_due:
            entries = ranked_entries(results[0], day, now)
            if entries:
                day.update(story=entries[0], alternatives=entries[1:], provider="openai")
        await save()
    if day.get("story") or not available(TASK):
        return
    if day.get("attempts", 0) >= 3 or now.timestamp() - day.get("attempted", 0) < 240:
        return
    day["attempted"] = now.timestamp()
    day["attempts"] = day.get("attempts", 0) + 1
    await save()
    lines = []
    async def local():
        for payload in request(day, mood, traits):
            line = extract(await generate(payload), payload)
            if line and line not in lines:
                lines.append(line)
    await asyncio.wait_for(local(), 180)
    story = addressed(re.sub(r"\d+-mal ", "", " ".join(lines)), day, now)
    if story:
        day.update(story=with_highlight(story, day, now), provider="ollama")
        await save()


async def rewrite_entry(day, mood, traits, now, generate):
    payload = cloud_request(day, mood, traits, diary_start(day, now), story_only=True)
    response = await asyncio.wait_for(generate(payload), 90)
    return ranked_entries(response, day, now)

def adopt_entry(day, text, now):
    """Adopt a reviewed OpenAI draft without regenerating tomorrow's thoughts."""
    text = " ".join(text.split())
    if not day.get("story") or not text.startswith("Liebes Tagebuch, meine Bewohner "):
        raise ValueError("Ein vorhandener Eintrag und ein vollständiger Entwurf sind erforderlich.")
    if len(text.split()) > 35 or len(text) > 350 or re.search(r"[<>{}]|https?://", text, re.I):
        raise ValueError("Ungültiger Tagebuchtext.")
    day.update(past_punchlines=previous_punchlines(day), story=text, alternatives=[],
               provider="openai", rewritten_at=now.timestamp())
