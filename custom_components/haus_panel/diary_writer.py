"""A single cloud task per HA day, with local fallback."""
import asyncio
import logging
from math import isfinite
import re

CLOUD = "ai_task.openai_ai_task"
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
    if day.get("stress"):
        return start + " haben ein gestresstes Haus. Mein Dach braucht heute Urlaub!"
    if day.get("music"):
        return start + " sollten meine Tanzschritte sehen. Bei der Musik wackelt sogar mein Fundament!"
    if day.get("rain"):
        return start + " hatten heute ein Dach über dem Kopf. Ich hatte Regen."
    return start + " wohnen in meinem Lieblingshaus. Gut, ich bin befangen."


# Only the selected qualitative observation enters the cloud prompt.
HIGHLIGHTS = {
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
        return "cold"
    if (reading("outside", 1) or 0) >= 30:
        return "hot"
    if (reading("noise", 1) or 0) >= 75:
        return "noise"
    if (reading("inside", 1) or 0) >= 28:
        return "inside"
    key = day.get("unusual_usage")
    return key if key in ("water", "heat", "power", "doors") else None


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
    if re.search(r"\b(ihr|euch|euer\w*|du|dich|dein\w*|menschen|bewohner)\b", rest, re.I):
        return None
    if not rest.strip() or "tagebuch" in rest.lower():
        return None
    if rest != body:
        result = start + rest
    else:
        result = start + " sollten das hier lesen. " + body
    result = brief(result, {})
    if re.search(r"\d", result or ""):
        return None
    return result


def context(day, mood, traits):
    facts = []
    if day.get("stress"):
        facts.append("Ich hatte einen stressigen Tag.")
    if day.get("milestone") == 1:
        facts.append("Ich bin heute eingezogen.")
    for key, event in (("music", "Ich hörte Musik."), ("sun", "Die Sonne schien."),
                       ("rain", "Es regnete."), ("whistles", "Ich habe gepfiffen."),
                       ("plays", "Ich habe gespielt."), ("record", "Neuer Solarrekord!")):
        if day.get(key):
            facts.append(event)
    trait = max(TRAITS, key=lambda k: traits.get(k, 0))
    nature = TRAITS[trait] if traits.get(trait) else "freundlich"
    if not facts:
        facts.append(f"Ich fühle mich {mood.lower()}.")
    return facts, nature


def request(day, mood, traits):
    facts, nature = context(day, mood, traits)

    def sentence(fact):
        prompt = ("Du bist Hüttchen, ein kleines lebendiges Haus. "
                  "Schreibe einen kurzen frechen deutschen Tagebuchsatz in Ich-Form mit trockenem Humor. "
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
        "Du bist Hüttchen, ein kleines Haus mit großem Mundwerk. Du hältst dich für das einzig "
        "vernünftige Mitglied des Haushalts. Spotte trocken, deutlich frech und sarkastisch. "
        "Deine Zuneigung verrätst du höchstens aus Versehen. "
        "Schreib auf Deutsch in Ich-Form, höchstens zwei kurze Sätze und 35 Wörter. "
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
    if highlight:
        prompt += " Hauptthema im Tagebuch: " + HIGHLIGHTS[highlight][0]
    if not story_only:
        prompt += (
            f" Zusätzlich {len(TOPICS)} unterschiedliche, eigenständige Gedanken für morgen. "
            "Je 3 bis 8 Wörter, höchstens 54 Zeichen. Keine Nummerierung, Ziffern oder Messwerte. "
            "Variiere Satzanfänge, Bilder und Pointen. Keine Kalendersprüche. "
            "Bei den drei absichtlich unsinnigen Tipps spielst du einen selbsternannten Experten. "
            "Verwende offensichtliche Wortwitze oder absurde Logik, etwa ein Keks pro Hand als "
            "ausgewogene Ernährung. Erfinde neue Pointen. Keine echten medizinischen oder finanziellen "
            "Empfehlungen, keine Heilversprechen oder gefährlichen Handlungen. "
            "Für die zehn Rückblicke verwende gestern und ausschließlich belegte Erlebnisse oder "
            "deine Stimmung. Bei wenig Stoff variiere deine Reaktion, erfinde keine Ereignisse. "
            "Keine Behauptungen über aktuelle Geräte, Personen oder das Wetter.")
    def field(description):
        return {"description": description, "required": True, "selector": {"text": {}}}
    structure = {"eintrag": field("Kurzer bissiger Tagebucheintrag mit Pointe.")}
    if not story_only:
        structure.update({f"gedanke{i}": field(topic) for i, topic in enumerate(TOPICS, 1)})
    return dict(entity_id=CLOUD, task_name="Hüttchens Tagebuch", instructions=prompt,
                structure=structure)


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


def cloud_text(response):
    data = response.get("data") if isinstance(response, dict) else None
    raw = data.get("eintrag") if isinstance(data, dict) else None
    if not isinstance(raw, str):
        return None
    text = " ".join(raw.split())
    if (15 <= len(text) <= 350 and re.search(r"\b(ich|mir|mich|mein\w*)\b", text, re.I)
            and not re.search(r"[<>{}]|https?://", text)):
        return text
    return None


def due(day, now, *, manual=False):
    if (not manual and now.hour < 21) or day.get("provider"):
        return False
    # Today's legacy Ollama story remains available until its replacement succeeds.
    if not day.get("cloud_attempted"):
        return True
    return (not day.get("story") and day.get("attempts", 0) < 3
            and now.timestamp() - day.get("attempted", 0) >= 240)


def brief(text, day):
    if not text:
        return None
    sentences = re.split(r"(?<=[.!?])\s+", text)
    if day.get("stress") and not re.search(r"stress|anstreng|hektisch", sentences[0], re.I):
        sentences.insert(0, "Heute war es ganz schön stressig!")
    result = []
    for line in sentences[:2]:
        if len(" ".join(result + [line]).split()) > 35:
            break
        result.append(line)
    return " ".join(result) or None


async def compose(day, mood, traits, now, available, save, generate, *, manual=False):
    if not due(day, now, manual=manual):
        return
    if not day.get("cloud_attempted") and available(CLOUD):
        # Persist before dispatch so a restart or timeout cannot trigger a second request.
        day["cloud_attempted"] = now.timestamp()
        await save()
        try:
            payload = cloud_request(day, mood, traits, diary_start(day, now))
            response = await asyncio.wait_for(generate(payload), 90)
            day["thoughts"] = thought_batch(response)
            await save()
            text = addressed(cloud_text(response), day, now)
        except Exception as err:
            logging.getLogger(__name__).warning("OpenAI-Tagebuch: %s", type(err).__name__)
            text = None
        if text:
            day.update(story=text, provider="openai")
            await save()
            return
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
    return addressed(cloud_text(response), day, now)
