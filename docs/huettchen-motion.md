# Bewegungen für Hüttchen

Unter **Weitere Bereiche → Hüttchens Alltag → Animationsstudio** lassen sich Augen, Mund, Arme und Körper getrennt einstellen. Über den Testmodus übernimmt „Alltag ansehen“ die simulierten Werte. Die Vorschau zeigt die wache Figur. Bei reduzierter Systembewegung bleibt die automatische Vorschau ruhig.

„+ Pose merken“ fügt die aktuelle Pose an den Ablauf an. Die Dauer unter „Ablauf“ gilt für den Übergang zur nächsten hinzugefügten Pose. „Lokal sichern“ ersetzt den Speicherplatz für die Pose und den Ablauf in diesem Browser. „Laden“ stellt beide wieder her.

## Spätere Ollama-Anbindung

Für eine spätere Anfrage kann das Backend das JSON-Schema aus `motionSchema` in `src/hut-motion.js` als Ausgabeformat verwenden. Export aus dem Projektordner mit `node --input-type=module -e "import {motionSchema} from './src/hut-motion.js'; console.log(JSON.stringify(motionSchema))"`. Das Modell erhält nur die benötigten Zustandswerte aus `life_context()`. Es besteht noch keine Verbindung zum Modell.

Beispiel für einen Blick nach links mit Zwinkern und Rückkehr zur Ausgangspose.

```json
{"frames":[
  {"ms":320,"pose":{"gazeX":-70,"tilt":-3}},
  {"ms":170,"pose":{"leftEye":0,"blush":100}},
  {"ms":440,"pose":{"leftEye":100,"blush":80,"gazeX":0,"tilt":0}}
]}
```

Links und rechts gelten aus Betrachterperspektive. Die erste Pose beginnt mit den neutralen Werten. Weggelassene Werte werden von der vorigen Pose übernommen. Maximal 16 Übergänge mit je 80 bis 3000 ms. Vor der Wiedergabe prüft `parseMotion` den gesamten Ablauf. Unbekannte Felder und ungültige Zahlen führen zur Ablehnung. `playMotion` liefert eine Abbruchfunktion. Bei Alarmen, Szenenwechseln und versteckter Ansicht muss die laufende Bewegung abgebrochen werden. Ein künftiger Sprachdienst sollte dieselben Grenzen schon im Backend prüfen und bei Fehlern das lokale Verhalten beibehalten.
