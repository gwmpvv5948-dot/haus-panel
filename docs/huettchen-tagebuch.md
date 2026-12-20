# Hüttchens Tagebuch

Unter **Weitere Bereiche → Hüttchens Alltag → Tagebuch & Charakter** erscheinen die gemeinsamen Erlebnisse. Der Einzugstag kommt aus dem bestehenden Lebensspeicher. Am Einführungstag lässt sich nur die letzte bekannte Streicheleinheit übernehmen, sofern sie am selben Tag lag. Danach zählt der Server jede angenommene Streicheleinheit einmal.

Die Integration speichert im bestehenden HA-Speicher `haus_panel.huettchen` Tageswerte für bis zu 60 Kalendertage, Einzugsdatum und den besten beobachteten PV-Wert seit Auswahl der Quelle. Alle fünf Minuten prüft sie Wetter, Musik und PV. Kurze Ereignisse zwischen zwei Beobachtungen können fehlen. Ein neuer Solarrekord erfordert einen höheren Tageswert als an allen zuvor beobachteten Tagen. Nach einem Quellenwechsel gilt eine neue Vergleichsbasis.

Administratoren wählen unter **Hüttchen · Puls-Figur → Tagebuch** optional eine Wetterentität, einen täglich zurückgesetzten Ertragssensor in Wh oder kWh und einen Lautsprecher. Ein laufender Player wird als Musik gewertet, außer bei erkennbarer TV- oder Videowiedergabe. Die Integration speichert keine Titel, Nachrichten oder Nutzerprofile.

Die sechs Charakterwerte beschreiben Tendenzen. Sie sind unabhängig voneinander und keine Ziele. Der aktuelle Tag und die 29 vorigen Kalendertage zählen, ältere Erlebnisse mit weniger Gewicht. Jeder Tagesbeitrag hat eine Obergrenze. Das Tagebuch läuft auch ohne Ollama und bei geschlossenem Panel.

## Der Abendbericht

Um 21 Uhr Ortszeit ruft HA für diesen Tag zwei getrennte Aufgaben jeweils höchstens einmal automatisch auf. `ai_task.huttchen_tagebuch` (GPT-6.3 Astra) schreibt das Tagebuch, `ai_task.huttchen_gedanken` (GPT-6.2 Sol) die Gedanken. Diese beiden OpenAI-Aufgaben müssen in HA mit den genannten Entitäts-IDs vorhanden sein. Die Integration speichert den Versuch vor dem Aufruf. Sie übergibt ausgewählte Tagesereignisse, die serverseitige Stimmung und die stärkste Charaktereigenschaft. Das iPhone kann geschlossen bleiben.

Bei Ausfall, Zeitüberschreitung nach 90 Sekunden oder unbrauchbarer Antwort bleibt ein bereits vorhandener Tagesbericht erhalten. Sonst übernimmt `ai_task.huttchen_lokal` mit bis zu zwei lokalen Aufrufen pro Versuch. Nach dem Start und alle fünf Minuten prüft HA bis Mitternacht, ob noch ein Eintrag fehlt. Es gibt höchstens drei lokale Versuche. Bei vollständigem Ausfall bleiben die Textbausteine erhalten. Spätere Ereignisse stehen unter „Erlebnisse des Tages“ und lösen keine weitere Anfrage aus.

## Braucht dich

Ab acht neu erschienenen Karten oder drei Warnungen bzw. Alarmen wird ein Tag als stressig markiert. Offene Karten bleiben über Mitternacht und Neustarts hinweg dieselbe Meldung. Erst nach dem Ende zählt die nächste Aktivierung neu. Die zentrale Alarmstufe, die gelben HA-Warnungen und die Alarmanlage werden im Hintergrund beobachtet. Andere Hinweise zählt der geöffnete Puls ab der ersten Anzeige. Bei der Einführung werden bereits aktive Meldungen einmal berücksichtigt. Frühere Ereignisse werden nicht nachträglich ermittelt.

Die Zahlen bleiben auch nach 21 Uhr aktuell. Der Abendbericht umfasst höchstens vier Sätze und 35 Wörter. Die KI erfährt nur, dass der Tag stressig war. Zahlen und Meldungstexte bleiben lokal.

## Gedanken im Puls

Eine eigene Anfrage an Sol fordert parallel zum Abendbericht 50 kurze Gedanken an. Neufassungen des Tagebuchs ändern die Gedanken nicht. Geeignete Antworten werden erst am nächsten HA-Kalendertag verwendet. Der Tageswechsel löst keine zusätzliche Anfrage aus. Für lokale Rückblicke übermittelt HA die erfassten Erlebnisse von heute und den sieben vorigen Tagen als Tageswerte. Die Freigaben sind dieselben wie beim Tagebuch.

Der geöffnete Puls zeigt nach etwa zehn Sekunden den ersten Gedanken, danach alle 10 bis 20 Sekunden sowie bei Ereignissen Gedanken an, solange keine dringende Warnung Vorrang hat. Ein Tipp löst eine kurze Reaktion aus. Für Gedankenblasen verwendet die App die gespeicherten Cloud-Texte und lokale Vorlagen. Sie ruft dafür weder Ollama noch OpenAI auf.

Unter Hüttchens Alltag → Testmodus → Gedanken auslösen lassen sich Beispiele ohne KI-Aufruf oder Speicheränderung anzeigen. Ein Dialog mit Texteingabe entfällt.

## Messwerte im Abendbericht

Die lokale Datei `/config/haus_panel_diary.json` ordnet den Schlüsseln `co2`, `noise`, `inside` und `outside` jeweils eine Liste von HA-Entitäten zu. Hüttchen ermittelt aus dem Recorder für jede Gruppe das Minimum und Maximum seit lokaler Mitternacht bis zum Abendbericht. Ohne Datei oder Messwerte bleibt der Bericht möglich.

Die Tagebuchanfrage kann mehrere qualitative Beobachtungen verbinden. Die Messwerte bleiben lokal. Unter den Messwerten hat die Hausleistung aus `peak_w` über 5.000 W Vorrang. Danach folgen CO₂ ab 3.000 ppm, Frost, Außenhitze ab 30 °C, Lautstärke ab 75 dB und Innenwärme ab 28 °C. Diese Auswahl betrifft nur das Tagebuch. Die täglichen Messbereiche stehen im Tagebuch unter „Messwerte“.

Die optionalen Gruppen `power`, `heat` und `water` verwenden jeweils den ersten eingetragenen Tageszähler für Hausstrom, Heizwärme und Wasser. Unter `doors` stehen die Türkontakte. Gezählt werden im Verlauf beobachtete Wechsel von geschlossen auf offen, keine Wiederverbindungen. Eine Tagesmenge fällt auf, wenn sie mindestens doppelt so hoch wie der positive Median der sieben vorherigen Abendberichte ist. Dafür müssen alle sieben Werte vorliegen.

## Zusätzliche Themen für den Abendbericht

Bei Frost und mindestens 20 °C innen darf Hüttchen mit seiner Isolierung angeben. Bei mindestens 30 °C draußen und einem Innenmaximum zwischen 18 und 24 °C spielt es Kühlbox. Maßgeblich sind die erfassten Tageswerte.

Nach den bisherigen Auffälligkeiten kommen weitere Themen infrage. Hüttchen vergleicht den Tagesertrag mit dem positiven Tagesverbrauch, kombiniert Regen mit Musik oder Sonne und wird ab zwölf Musikbeobachtungen zur Konzerthalle. Die Beobachtungen müssen weder gleichzeitig noch durchgehend erfolgt sein. Der Vergleich der Tageszähler sagt nichts über eine Netzeinspeisung aus.

## Beobachtungen für die Themenauswahl

Die optionalen Listen in `/config/haus_panel_diary.json` ergänzen die fünfminütige Beobachtung. Eine in der App ausgewählte Quelle hat Vorrang. Bei leerer Auswahl nutzt Hüttchen den ersten Wetterdienst aus `outside`, die Lautsprecher aus `speaker` und den ersten Tagesertrag aus `pv_day`. Zum Abschalten die entsprechenden Ersatzquellen entfernen. Die Werte fließen auch in die bestehende Charakterentwicklung ein.

| Quelle | Auslöser |
| --- | --- |
| kitchen | Licht zwischen 4 und 6 Uhr |
| garden | Zwischen 1 und 6 Uhr seit mindestens einer Stunde Licht |
| garage_night | Aktive Garagentorwarnung zwischen Mitternacht und 6 Uhr |
| window | Seit mindestens zwei Stunden offen und zum Messzeitpunkt Regen |
| attic | Ab 29 °C |
| batteries, car_charge | Sensorbatterie bis 10 % oder Autoakku bis 15 % |
| co2 | Am selben Sensor erst mindestens 2.000 und später höchstens 1.000 ppm am selben Tag. Der Zwischenspeicher geht beim Neustart verloren. |
| Wetterdienst | Schnee oder Wind ab 62 km/h |

Als Hauptthema haben Einzugsjubiläum, Silvester und Weihnachten Vorrang. Einzelne Beobachtungen einschließlich des Leuchtturmtraums kommen frühestens nach sieben Kalendertagen erneut als Hauptthema infrage. Sonntags zählen mindestens drei Tage mit frühem Küchenlicht oder Musik für einen Wochenrückblick. Frost oder Hitze nach sieben Tagesberichten ohne den jeweiligen Ausschlag können das Thema ergänzen, wenn noch keines ausgewählt wurde. Danach gilt die bisherige Auswahl aus Messwerten.

Gespeichert werden Tagesmerkmale und das ausgewählte Thema. Für die neuen Beobachtungen erhält die bestehende KI-Anfrage qualitative Hinweise zu den ausgewählten Themen. Namen, genaue Uhrzeiten, Entitätskennungen und Messwerte werden dafür nicht übertragen. Ein aktives Licht gilt nicht als Nachweis, dass sich jemand im Raum aufhält.

## Tagesverlauf und Neufassung

Beim Abendbericht und bei einer Neufassung liest Hüttchen den Recorder ab lokaler Mitternacht. Unter `speaker` steht je ein Player pro Lautsprecher. Die Auswahl in der App hat Vorrang. Als Musik zählt `playing` mit Inhaltstyp `music` ohne TV-Quelle. Überlappende Intervalle zählen nur einmal. Die Dauer wird als Summe in Minuten gespeichert. Titel werden lokal auf Hinweise wie „Christmas“, „Weihnacht“, „Jingle Bell“ oder „Stille Nacht“ geprüft. Ein positiver Treffer ist ein Indiz, keine vollständige Genreerkennung.

Bei mindestens vier Stunden Licht an einer Leuchte aus `child_light` wird nur das Tagesmerkmal „lange Licht im Kinderzimmer“ gespeichert. Die optionalen `birthday`-Helfer im Format TT.MM ergeben gemeinsam ein anonymes Geburtstagsmerkmal. Die vier Adventssonntage ergeben sich aus dem Kalender, auch wenn der vierte auf Heiligabend fällt.

Bis zu drei Themen kommen in die engere Auswahl. Hüttchen bevorzugt neue Themen gegenüber denen der letzten sieben Kalendertage. Die Auswahl ist ein Näherungswert für die tatsächlich erwähnten Themen. Pfeifen kommt nur an ereignisarmen Tagen infrage. Die Aktion `haus_panel.write_today` mit `rewrite: true` prüft den Verlauf erneut, lässt bisherige Themen erneut zu und verwirft wiederholte Schlusssätze. Die Prüfung ignoriert Großschreibung und Satzzeichen. Sie berücksichtigt alle seit Einführung dieser Prüfung gespeicherten Varianten des Tages. Sinngleiche Umformulierungen können durchkommen. Bereits erzeugte Gedanken bleiben erhalten.

## Auswahl der Pointe

Die OpenAI-Aufgabe entwirft fünf vollständige Einträge und liefert in derselben Antwort eine Rangfolge. Die Integration prüft diese Reihenfolge, überspringt ungültige Einträge, abgeschnittene Pointen und wiederholte Schlusssätze. Der beste gültige Vorschlag erscheint im Tagebuch. Die übrigen gültigen Texte bleiben in dieser Reihenfolge als `alternatives` beim Tagesdatensatz und werden nicht an das Panel übermittelt. Eine erfolgreiche Neufassung ersetzt auch die Alternativen. Bei ungültiger Rangfolge bleibt der bisherige Eintrag erhalten. Die lokale Ersatzgenerierung arbeitet weiterhin ohne Rangfolge.

Administratoren können mit `haus_panel.write_today` im Feld `draft` einen geprüften OpenAI-Entwurf für den heutigen Eintrag übernehmen. Der Text beginnt mit „Liebes Tagebuch, meine Bewohner “. Die Aktion ersetzt die bisherigen Varianten und lässt die vorbereiteten Gedanken unverändert.
