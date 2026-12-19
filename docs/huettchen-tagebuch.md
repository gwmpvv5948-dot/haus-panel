# Hüttchens Tagebuch

Unter **Weitere Bereiche → Hüttchens Alltag → Tagebuch & Charakter** erscheinen die gemeinsamen Erlebnisse. Der Einzugstag kommt aus dem bestehenden Lebensspeicher. Am Einführungstag lässt sich nur die letzte bekannte Streicheleinheit übernehmen, sofern sie am selben Tag lag. Danach zählt der Server jede angenommene Streicheleinheit einmal.

Die Integration speichert im bestehenden HA-Speicher `haus_panel.huettchen` Tageswerte für bis zu 60 Kalendertage, Einzugsdatum und den besten beobachteten PV-Wert seit Auswahl der Quelle. Alle fünf Minuten prüft sie Wetter, Musik und PV. Kurze Ereignisse zwischen zwei Beobachtungen können fehlen. Ein neuer Solarrekord erfordert einen höheren Tageswert als an allen zuvor beobachteten Tagen. Nach einem Quellenwechsel gilt eine neue Vergleichsbasis.

Administratoren wählen unter **Hüttchen · Puls-Figur → Tagebuch** optional eine Wetterentität, einen täglich zurückgesetzten Ertragssensor in Wh oder kWh und einen Lautsprecher. Ein laufender Player wird als Musik gewertet, außer bei erkennbarer TV- oder Videowiedergabe. Die Integration speichert keine Titel, Nachrichten oder Nutzerprofile.

Die sechs Charakterwerte beschreiben Tendenzen. Sie sind unabhängig voneinander und keine Ziele. Der aktuelle Tag und die 29 vorigen Kalendertage zählen, ältere Erlebnisse mit weniger Gewicht. Jeder Tagesbeitrag hat eine Obergrenze. Das Tagebuch läuft auch ohne Ollama und bei geschlossenem Panel.

## Der Abendbericht

Um 21 Uhr Ortszeit ruft HA für diesen Tag höchstens einmal die Aufgabe `ai_task.openai_ai_task` auf. Die Integration speichert den Versuch vor dem Aufruf. Sie übergibt ausgewählte Tagesereignisse, die serverseitige Stimmung und die stärkste Charaktereigenschaft. Das iPhone kann geschlossen bleiben.

Bei Ausfall, Zeitüberschreitung nach 90 Sekunden oder unbrauchbarer Antwort bleibt ein bereits vorhandener Tagesbericht erhalten. Sonst übernimmt `ai_task.huttchen_lokal` mit bis zu zwei lokalen Aufrufen pro Versuch. Nach dem Start und alle fünf Minuten prüft HA bis Mitternacht, ob noch ein Eintrag fehlt. Es gibt höchstens drei lokale Versuche. Bei vollständigem Ausfall bleiben die Textbausteine erhalten. Spätere Ereignisse stehen unter „Erlebnisse des Tages“ und lösen keine weitere Anfrage aus.

## Braucht dich

Ab acht neu erschienenen Karten oder drei Warnungen bzw. Alarmen wird ein Tag als stressig markiert. Offene Karten bleiben über Mitternacht und Neustarts hinweg dieselbe Meldung. Erst nach dem Ende zählt die nächste Aktivierung neu. Die zentrale Alarmstufe, die gelben HA-Warnungen und die Alarmanlage werden im Hintergrund beobachtet. Andere Hinweise zählt der geöffnete Puls ab der ersten Anzeige. Bei der Einführung werden bereits aktive Meldungen einmal berücksichtigt. Frühere Ereignisse werden nicht nachträglich ermittelt.

Die Zahlen bleiben auch nach 21 Uhr aktuell. Der Abendbericht umfasst höchstens zwei Sätze und 35 Wörter. Die KI erfährt nur, dass der Tag stressig war. Zahlen und Meldungstexte bleiben lokal.

## Gedanken im Puls

Die Cloud-Aufgabe fordert mit dem Abendbericht in derselben Anfrage 50 kurze Gedanken an. Geeignete Antworten werden erst am nächsten HA-Kalendertag verwendet. Der Tageswechsel löst keine zusätzliche Anfrage aus. Für lokale Rückblicke übermittelt HA die erfassten Erlebnisse von heute und den sieben vorigen Tagen als Tageswerte. Die Freigaben sind dieselben wie beim Tagebuch.

Der geöffnete Puls zeigt nach etwa zehn Sekunden den ersten Gedanken, danach alle 10 bis 20 Sekunden sowie bei Ereignissen Gedanken an, solange keine dringende Warnung Vorrang hat. Ein Tipp löst eine kurze Reaktion aus. Für Gedankenblasen verwendet die App die gespeicherten Cloud-Texte und lokale Vorlagen. Sie ruft dafür weder Ollama noch OpenAI auf.

Unter Hüttchens Alltag → Testmodus → Gedanken auslösen lassen sich Beispiele ohne KI-Aufruf oder Speicheränderung anzeigen. Ein Dialog mit Texteingabe entfällt.

## Messwerte im Abendbericht

Die lokale Datei `/config/haus_panel_diary.json` ordnet den Schlüsseln `co2`, `noise`, `inside` und `outside` jeweils eine Liste von HA-Entitäten zu. Hüttchen ermittelt aus dem Recorder für jede Gruppe das Minimum und Maximum seit lokaler Mitternacht bis zum Abendbericht. Ohne Datei oder Messwerte bleibt der Bericht möglich.

Die gemeinsame OpenAI-Anfrage enthält höchstens eine qualitative Auffälligkeit. Die Messwerte bleiben lokal. Vorrang hat die Hausleistung aus `peak_w` über 5.000 W. Danach folgen CO₂ ab 3.000 ppm, Frost, Außenhitze ab 30 °C, Lautstärke ab 75 dB und Innenwärme ab 28 °C. Diese Auswahl betrifft nur das Tagebuch. Die täglichen Messbereiche stehen im Tagebuch unter „Messwerte“.

Die optionalen Gruppen `power`, `heat` und `water` verwenden jeweils den ersten eingetragenen Tageszähler für Hausstrom, Heizwärme und Wasser. Unter `doors` stehen die Türkontakte. Gezählt werden im Verlauf beobachtete Wechsel von geschlossen auf offen, keine Wiederverbindungen. Eine Tagesmenge fällt auf, wenn sie mindestens doppelt so hoch wie der positive Median der sieben vorherigen Abendberichte ist. Dafür müssen alle sieben Werte vorliegen.
