# Hüttchen

Ein eigenes Panel für Home Assistant ab **2025.1**. Haus-Puls zeigt offene Hinweise, der Raum-Stapel steuert Geräte direkt auf den Kacheln und der Energiefluss zeigt Erzeugung und Verbrauch. Das Panel verwendet die Anmeldung und Rechte von Home Assistant. Es braucht keinen separaten Token und keinen YAML-Eintrag.

<p>
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/puls.png" width="31%" alt="Haus-Puls mit offener Haustür und Sonos">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/raeume.png" width="31%" alt="Licht, Rollo und Heizung im Wohnzimmer">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/energie.png" width="31%" alt="Energiefluss und Tagesertrag">
</p>

## TV und Garagenzugriff

**TV** rechts neben Energie öffnet die installierte SofaBaton-X-Oberfläche als Layer. Das SofaBaton-Panel muss in Home Assistant für das angemeldete Konto freigegeben sein. Die Kindersicht bietet keinen TV-Zugriff.

Bei eingerichtetem privaten Profil kann der Garagenregler schon während des Starts erscheinen. Hüttchen benötigt eine angemeldete HA-Verbindung, die eindeutige Zuordnung des Impulsantriebs und die Freigabe für den Direktbetrieb. Der Schieberegler und Stopp verwenden die gleichen Prüfungen wie Haus-Puls. Bei einem Impulstaster kann ein Stopp-Impuls ein stehendes Tor in Bewegung setzen.

## Spotify einrichten

Unter **Meine Musik → Spotify verbinden** führt Hüttchen durch Anmeldung, Soloist, Schlüssel und Kopplung. Der Fortschritt bleibt sichtbar. Wer die Zwischenablage im Browser nicht nutzen kann, fügt den Schlüssel manuell ein.

Die Einrichtung setzt Spotify Premium und ein mit Home Assistant verknüpftes persönliches Music-Assistant-Benutzerkonto voraus. Das Paket enthält keine persönlichen Kontozuordnungen oder Schlüssel.

<p>
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/v0.9.0/puls.jpg" width="31%" alt="Haus-Puls im Demomodus">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/v0.9.0/spotify.jpg" width="31%" alt="Persönliches Spotify verbinden">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/v0.9.0/soloist.jpg" width="31%" alt="Soloist-Schlüssel übernehmen oder manuell einfügen">
</p>

## Installation über HACS

1. In HACS unter **⋮ → Benutzerdefinierte Repositories** die URL `https://github.com/gwmpvv5948-dot/haus-panel` mit Typ **Integration** eintragen.
2. **Hüttchen** suchen und herunterladen.
3. Home Assistant neu starten.
4. Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **Hüttchen** suchen. Titel, Symbol, Pfad und Zugriff wählen.
5. Über **Konfigurieren** Bereiche, Geräte und Szenen auswählen. Zum Ausprobieren **Demo** einschalten. In der Demo bleiben alle Aktionen lokal. Außerhalb der Demo werden echte Geräte gesteuert.

**Manuell** **Hüttchen.zip** oder das baugleiche [HACS-Archiv](https://github.com/gwmpvv5948-dot/haus-panel/releases/latest/download/haus_panel.zip) direkt nach `/config/custom_components/haus_panel/` entpacken. Die Datei `manifest.json` muss unmittelbar darin liegen. Alternativ den Ordner `custom_components/haus_panel` aus dem Quellcode des Releases kopieren. Dann ab Schritt 3 fortfahren.

**Updates** über HACS → Aktualisieren installieren und Home Assistant neu starten. Die Integration versieht das Frontend automatisch mit der installierten Versionsnummer.

## Hüttchens Alltag

Unter **Weitere Bereiche → Hüttchens Alltag** siehst du die Stimmung und kannst Hüttchen streicheln. Wenn der Puls keine Warnung zeigt und Hüttchen wach ist, kannst du auch waagerecht über die Figur streichen. Ein kurzer Tipp behält seine bisherige Funktion. Streicheln erhöht Zuneigung und Beschäftigung höchstens einmal in 15 Sekunden. Die Zufriedenheit ist der Mittelwert der vier Bedürfnisse.

Unter **Weitere Bereiche → Hüttchen · Puls-Figur** schaltest du „Lebendiges Hüttchen“ auf diesem Gerät aus oder ein. Die gemeinsame Simulation läuft in Home Assistant weiter. Administratoren legen hier die Schlafzeiten in der HA-Zeitzone fest (anfangs 22:30 bis 06:00 Uhr) und können einen Raumtemperatursensor mit °C oder °F wählen. Der frühere lokale Zeitplan gilt bei deaktivierter oder nicht verfügbarer Simulation. Ein lokaler Nachtmodus wirkt weiter auf die Figur.

Home Assistant aktualisiert den Zustand alle fünf Minuten und bei Interaktionen. Geöffnete Geräte fragen ihn alle 30 Sekunden ab. Der Speicher `haus_panel.huettchen` enthält den aktuellen Zustand und den gemeinsamen Zeitplan. Die Demo zeigt nur lokale Beispielwerte. Zusätzliche Helfer und Ollama sind nicht erforderlich.

Für eine spätere Sprachintegration liefert `life_context()` ausschließlich Bedürfnisse, Stimmung, Beschäftigung und Lebenstag. Die Administratoreinstellungen ergänzt erst die WebSocket-Antwort. Die Simulation selbst benötigt keine Modellantwort.

### Testmodus

Öffne **Weitere Bereiche → Hüttchens Alltag → Testmodus öffnen**. Die Vorschau kopiert die vier aktuellen Bedürfnisse und beginnt um 12 Uhr, bei schlafendem Hüttchen um 23 Uhr. Eine Stimmung lädt passende Beispielwerte. Die Animationsauswahl zeigt eine Szene unabhängig von der Stimmung. Änderungen an den Reglern, Streicheln oder Zeitsprünge wechseln wieder zur automatischen Animation.

Mit **+1 h**, **+6 h** und **+12 h** vergehen in der Vorschau jeweils simulierte Stunden. Die Testnacht dauert von 22:30 bis 06:00 Uhr, das Raumklima ist neutral. „Zurücksetzen“ übernimmt die aktuellen Werte erneut. Beim Schließen verfallen alle Teständerungen. Die echte Simulation läuft unabhängig weiter.

## Als Web-App auf dem iPhone

Bei Standardpfad `/haus` einmalig in Safari auf dem HA-Server `/haus_panel_files/home.html` aufrufen. Über **Teilen → Zu Home-Bildschirm hinzufügen** die Option **Als Web-App öffnen** aktivieren. Dann **Hüttchen** vom Home-Bildschirm starten und bei Bedarf erneut anmelden. Die Startseite enthält keine Zugangsdaten. Die App benötigt eine Verbindung zum HA-Server. Bei einem lokalen Server ist sie nur im Heimnetz oder über einen eingerichteten Fernzugang erreichbar.

Das App-Symbol zeigt das farbige Hüttchen. Falls ein vorhandenes iPhone-Symbol noch das alte Bild zeigt, füge die Startseite erneut zum Home-Bildschirm hinzu. In der HA-Seitenleiste übernimmt das einfarbige Symbol `huettchen:haus` die Farbe des aktiven Designs. Ein individuell gewähltes Symbol bleibt erhalten.

## Bedienung

In der Companion-App oder im Browser über die Seitenleiste **Hüttchen** öffnen. Für ein Wanddisplay den gewählten Pfad (standardmäßig `/haus`) im Kiosk-Modus aufrufen. Ab 900 px verfügbarer Panelbreite erscheinen Puls und Räume nebeneinander. Der Leistungsmodus verzichtet auf Hintergrundunschärfe im Glas.

- **Räume** durch seitliches Wischen oder mit den Pfeilen wechseln. **+ N weitere** klappt zusätzliche Geräte auf.
- **Geräte** kurz antippen zum Schalten. Für Helligkeit oder Rolloposition direkt auf der Kachel nach oben oder unten ziehen. Ein Tipp auf ein Rollo hat keine Wirkung. Für Lüfterstufe oder Lautstärke eine Viertelsekunde ruhig halten und nach dem Aufleuchten senkrecht ziehen. Die letzte Änderung lässt sich fünf Sekunden lang rückgängig machen. Über **•••** sind Lichtfarbe und Lüfterdetails erreichbar.
- **Klima** mit − und + in Schritten von 0,5 °C einstellen oder die Solltemperatur für den Drehregler antippen. Der Wert wird 600 ms nach der letzten Eingabe gesendet.
- **Musik** antippen für Wiedergabe und Lautstärke im Mini-Player.
- **Garage öffnen** im Puls oder unter Sicherheit. Den Griff mindestens 85 % nach rechts schieben und bei aktivierter Bestätigung im Blatt bestätigen. Nur bei freier Sicht bedienen. Ein Tipp auf den Regler löst nichts aus.
- **Grundriss** über das Symbol im Raumkopf öffnen. Optional eine SVG mit `viewBox` unter `/config/www/` ablegen. Pfade, Rechtecke oder Polygone ohne Transformationen erhalten die jeweilige Bereichs-ID als `id`. Die Datei ist über `/local/` öffentlich erreichbar. Nur schematische, unkritische Pläne verwenden.
- **Tastatur** mit Tab navigieren, mit Pfeiltasten regeln und mit Leertaste schalten. F2 öffnet Details. Beim Verriegeln den Regler über 80 % bewegen und per Eingabe bestätigen.
- **Haus sichern** verriegelt ausgewählte Schlösser und schaltet die erfassten Lichter aus. Vor der ersten Verwendung die Sicherheitsauswahl prüfen. Für Benachrichtigungen bei geschlossener App eigene HA-Automationen mit der Companion-App verwenden.

![Wanddisplay im Demo-Modus](https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/wand.png)

## Home-Status

Einen Dropdown-Helfer **Home-Status** mit **Zuhause**, **Schlafen**, **Unterwegs** und **Urlaub** anlegen. Das Panel erkennt ihn beim Laden anhand des Namens und der Optionen. Im Haus-Puls auf die Statusüberschrift tippen, um den gemeinsamen Wert zu ändern. Eine manuelle Auswahl schaltet keine Geräte. Die bestätigten Routinen setzen den Status auf **Schlafen** bzw. **Zuhause**.

Bei **Zuhause** entfällt tagsüber ausschließlich der Hinweis zum offenen HAUS-OPS-Riegelkontakt „Türschloss“. Die Sicherheitsübersicht, der tatsächliche Haustürkontakt, Offline-Hinweise und Alarme bleiben unverändert.

## Braucht dich

Rot steht vor Gelb. Der Haus-Puls wertet Live-Zustände aus, solange das Panel geöffnet ist. Die Hinweise ändern keine Alarmregeln oder Benachrichtigungen in Home Assistant.

| Meldung | Zuhause | Schlafen | Unterwegs | Urlaub |
|---|---|---|---|---|
| Riegel offen | – | Rot | Rot | Rot |
| Tür oder Garage offen | Gelb | Rot | Rot | Rot |
| Fenster offen | Gelb bei Regen | Gelb | Rot | Rot |
| Licht im EG, TV-Strom, Musik oder hohe Lüftung | – | Gelb | Gelb | Gelb |
| Gartenlicht | – | Gelb | – | Gelb |
| Wasser | Gelb bei Auffälligkeit | Gelb | Rot | Rot |
| Bewegung innen | – | – | Rot | Rot |
| Kritische Luftqualität | Gelb | Gelb | Gelb | Gelb |

Bei einem Hauszähler verwendet das Panel die Zählerdifferenz der letzten fünf Minuten seit dem Statuswechsel. Zuhause gelten die Verbrauchsgrenzen aus HAUS-OPS (Standard 300 Liter in 30 Minuten) oder der konfigurierte Grenzwert eines direkten Durchflusssensors. Ohne Recorder beginnt die Auswertung mit den Live-Messungen. Einheitenlose HAUS-OPS-Zähler werden als m³ gelesen.

Die Aktionen betreffen die aktuell gemeldete Gruppe. Bei einem TV-Stromschalter meldet das Panel nur die Stromversorgung. Das Ausschalten trennt die Versorgung. Die Lüftungsaktion beendet einen aktiven Boost. Weder Bewegungs- noch Wasserhinweise schalten automatisch Geräte.

## Garagentor

Das Panel erkennt ein eindeutiges Cover mit Geräteklasse `garage`. Alternativ das Tor in den Integrationsoptionen wählen. Die Bestätigung ist standardmäßig aktiv. Home Assistant prüft die Berechtigungen bei jedem Aufruf. Bei unterstützten Antrieben steht zum Schließen ein Regler nach links und für die laufende Fahrt Stopp zur Verfügung. Keinen Torbefehl in Szenen oder Skripte für das Szenenmenü aufnehmen.

Der HAUS-OPS-Ersatz für Impulsantriebe benötigt einen eindeutigen Kontakt „Garagentor“ und einen einbezogenen, geschützten Schalter mit Endung `garagentor` und automatischer Relaisabschaltung. Beide Richtungen nutzen denselben Impulstaster. Der Kontakt unterscheidet nur geschlossen und nicht geschlossen. Zum Schließen nach links schieben und bei freier Sicht bestätigen, dass das Tor vollständig offen ist, stillsteht und der Bereich frei ist. Während einer Fahrt kann ein Impuls das Tor stoppen oder die Richtung ändern. Im bestätigungspflichtigen Modus ist die Rückfrage beim Schließen immer erforderlich.

Im Puls liegt die Tor-Pille direkt unter dem Hausstatus. Tippen auf den Namen öffnet Sicherheit mit dem heutigen Verlauf. Der Regler löst erst beim Loslassen ab 85 % aus. Die rote Offen-Warnung ersetzt die Pille nach zehn Minuten oder bei Dunkelheit. Warnzeit und Sonnenuntergangsregel sind einstellbar. Nach 30 Minuten ohne Verbindung erscheint ein Hinweis.

Beim Laden und stündlich liest das Panel bis zu 30 Tage Torverlauf von Home Assistant. Die verfügbare Dauer hängt von der Recorder-Aufbewahrung ab. Mindestens fünf Öffnungen mit maximal 20 Minuten Abstand zwischen benachbarten Uhrzeiten bilden eine Gruppe, getrennt nach Werktagen und Wochenenden. Im Zeitfenster von ±30 Minuten erscheint „Gleich dran“. Nach links wischen blendet den Vorschlag im aktuellen Browser bis zum nächsten Fenster aus. Der Verlauf bleibt im Arbeitsspeicher. Den letzten bekannten Torzustand mit Zeitstempel speichert das Panel pro Benutzer und Tor lokal. Bei fehlender Rückmeldung erscheint „Zuletzt“ mit diesem Stand oder dem neuesten verfügbaren Wert aus dem Verlauf. Die Bedienung bleibt bis zur aktuellen Rückmeldung gesperrt. Standort- und Anwesenheitssensoren werden dafür nicht verwendet.

Standardfahrzeit sind acht Sekunden. Bei echten Fahrzuständen kann das Panel den Median der letzten 20 Fahrten übernehmen (3–60 Sekunden). Bei Impulsantrieben ist die Öffnungszeit eine Schätzung, weil ein einzelner Kontakt die vollständig geöffnete Endlage nicht meldet. Stopp setzt einen unterstützten Cover-Befehl voraus. Die Anzeige ersetzt keine Sichtprüfung.

## Morgen und Nacht

Bei passender HAUS-OPS-Zuordnung erscheint im Haus-Puls eine Karte. Nur das Bestätigen per Schieberegler startet die Routine. Maßgeblich ist die Zeitzone von Home Assistant.

- **22–5 Uhr · Gute Nacht** schließt die Rollos Küche und Terrasse, schaltet ausgewählte EG- und Gartenlichter aus und stellt die HAUS-OPS-Lüftung auf Low. Ein laufender Lüftungsboost wird beendet.
- **Ab 5 Uhr bis 10 Uhr, am Wochenende bis 11 Uhr · Guten Morgen** öffnet dieselben Rollos und schaltet nur bei Sonne unter dem Horizont Esstisch, Küchenschrank und die Fado im Esszimmer ein. Dimmbare Lampen erhalten 30 %. Garten und Lüftung bleiben unverändert.

Morgens startet zusätzlich der konfigurierte HAUS-OPS-Radio-Shortcut. Nach Erfolg bleibt die Karte für dieses Zeitfenster im jeweiligen Browser ausgeblendet. Der Abgleich der Zielzustände läuft bei geöffnetem Panel bis zu einer Minute. Fehlt die eindeutige Zuordnung beider Rollos, wird die Karte ausgeblendet.

## Zuordnung aus HAUS-OPS und Strommanager

Mit gespeicherter Lichtauswahl übernimmt Hüttchen Leuchten einschließlich Lichtschaltern, Rollos, Raumklima, Schalter und Lautsprecher aus HAUS-OPS. Die Zugangsliste bestimmt die Sicherheitsanzeige. Manuell gewählte Kontakte und Schlösser haben Vorrang. Offline-Zustände erscheinen an den Gerätekacheln, Sicherheitsausfälle zusätzlich im Haus-Puls. Bei doppelt belegten Thermostaten wird nur eine eindeutige Raumzuordnung über das Kürzel verwendet.

Mit Zugriff auf den Strommanager berechnet das Panel die aktuelle PV-Leistung aus Dach, Garage und Schuppen. Der Hausverbrauch ergibt sich aus der Wechselrichterleistung auf der AC-Seite plus Garage und Schuppen plus Netzbezug bzw. abzüglich Einspeisung und abzüglich Wallbox. Bei veralteten Messungen fehlt der betroffene Wert. Ohne Zugriff verwendet das Panel die Leistungssensoren aus HAUS-OPS oder Home Assistant. Die Zuordnungen bleiben in der jeweiligen Installation.

## HAUS-OPS im Haus-Puls

<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/alarme.png" width="300" alt="Haus-Puls mit rotem und gelbem Beispielalarm">

Das Panel liest beim Öffnen die gespeicherten HAUS-OPS-Zuordnungen und ersatzweise die YAML-Einstellungen. Nach Änderungen dort die Seite neu laden. Unter **Konfigurieren** lassen sich Alarmstufe, Quittier-Helfer und gelbe Alerts bei Bedarf manuell zuordnen. Ohne hinterlegte Zuordnung verwendet das Panel `sensor.alarmstufe`, `input_boolean.alarm_quittiert` und vorhandene `alert.*_gelb`. Eine in HAUS-OPS ausdrücklich leere Liste bleibt leer.

- **Gelb** zeigt die ausgewählten Alerts. Zum Quittieren 1,2 Sekunden halten (auch per Leertaste oder Eingabe). `alert.turn_off` quittiert die Warnung in Home Assistant. Sie bleibt bis `idle` sichtbar. Für kritische Innenluft unterstützt das Panel den [gemeinsamen Luftalarm](docs/haus-ops/README.md). Ohne diesen Alarm bleiben die im Browser berechnete Luftwarnung und eine ältere gelbe Sammelstufe lokal.
- **Rot** hat Vorrang. Die Karte zeigt die Ursachen aus `ursachen`. Quittieren aktiviert den gemeinsamen Helfer. Seine Rücksetzung beim Ende der roten Alarmstufe übernimmt die HAUS-OPS-Automation. Ohne Helfer gilt die Quittierung nur im geöffneten Panel. Die rote Anzeige bleibt bis zum Ende der Ursache.
- **Stumm 30 min** pausiert die Erinnerung für genau diese Meldung im geöffneten Hüttchen. Andere Geräte, die HAUS-OPS-Anzeige und Push-Nachrichten bleiben unverändert. Bei geschlossenem oder verborgenem Panel erfolgen keine Erinnerungen. Das Panel dient der Anzeige und Steuerung, die Alarmregeln laufen weiterhin in Home Assistant.
- **Demo** unter Konfigurieren aktivieren und über **Weitere Bereiche → Demo** Gelb, Rot oder beide ausprobieren. Das verändert keine echten Entitäten.

## Daten und Fehlersuche

Bereiche, Geräte und Sensor-Geräteklassen in Home Assistant pflegen. Die aktuelle Person muss mit dem HA-Benutzer verknüpft sein. Der optionale Timer startet einen HA-Timer. Eine Automation legt fest, was bei dessen Ablauf mit der Lüftung passiert.

Die Jahres- und Tageswerte benötigen Recorder-Langzeitstatistiken der Zähler im Energie-Dashboard. Für aktuelle Flüsse dort Leistungssensoren hinterlegen. Ohne eingerichtete Stromquellen lassen sich die Leistungssensoren unter **Konfigurieren** direkt wählen. Positiv bedeutet Netzbezug bzw. Akkuladung. Fehlen Messwerte, erscheint ein Strich. Preise und Texte zur nächsten Automatik in `src/config.js` sind Beispiele. Für abweichende Tarife diese anpassen und neu bauen.

Bei Problemen **Weitere Bereiche → ⓘ** für die Version prüfen, Browser-Cache leeren und die HA-Protokolle ansehen. Optional in der bestehenden Logger-Konfiguration aktivieren

```yaml
logger:
  logs:
    custom_components.haus_panel: debug
```

## Entwicklung

Node.js 22 mit `npm ci`, `npm test` und `npm run build` verwenden. `npm run watch` beobachtet die Quellen. Nur `src/` bearbeiten und das erzeugte Bundle samt Source Map im selben Commit einchecken. Versions-Tags im Format `v0.1.0` lösen den Release-Workflow aus. Lizenz MIT.

### Touch-Test

Nach `npm run build` einmal `npm install --no-save --package-lock=false playwright-core@1.58.2` ausführen. Mit `CHROME_PATH=/pfad/zu/chrome node tests/touch.cjs` den Test gegen lokale, simulierte Geräte starten. Er verwendet keine Verbindung zum HA-Server.

### Optionaler MQTT-Ersatzkontakt
Bei einem ausgefallenen Impulstor-Kontakt kann ein lokaler HA-Sensor `sensor.haus_panel_gate_check` die Ersatzquelle zuordnen. Sein Zustand hat das Format `binary_sensor.primary|binary_sensor.mqtt|off|<Unixsekunden>`. Die lokale Konfiguration muss die Geräteidentität und MQTT-Zugehörigkeit prüfen und den Zeitstempel ausschließlich bei erfolgreicher direkter Abfrage des physischen Kontakts aktualisieren. Alle zehn Sekunden abfragen, bei Fehlern auf unavailable setzen. Der Wert on/off muss mit dem MQTT-Torkontakt übereinstimmen und die Abfrage weniger als 20 Sekunden zurückliegen. Bei Rückkehr hat der Hauptkontakt Vorrang. Ein Quellenwechsel verwirft laufende Bestätigungen.

Die Zuordnung aktiviert auch den Impuls-Stopp für Antriebe mit der Folge Fahrt, Stopp, Gegenrichtung. Nur bei diesem Verhalten einrichten. Während der geschätzten Fahrt sendet Stopp einmal switch.turn_on ohne Rückfrage. Nur bei sichtbarer Bewegung verwenden. Ein bereits stehendes Tor kann anlaufen. Nach dem Impuls ist die Richtung unbestätigt. Bis zur geschlossenen Rückmeldung den lokalen Taster nutzen.

Bei ausdrücklich gewünschter Direktbedienung das Feld `|direct` an den Prüfwert anhängen. Dann löst vollständiges Schieben den Impuls ohne Rückfrage aus. Der Endkontakt kann weder Stillstand noch einen freien Fahrweg bestätigen.
Im Direktmodus aktiviert `sensor.haus_panel_gate_direct` mit der ID des Hauptkontakts den Impulsantrieb. Alternativ in den Optionen Impuls-Entity und Torkontakt gemeinsam auswählen. Nur für einen selbst zurücksetzenden Impuls mit der Schaltfolge Fahrt, Stopp, Gegenrichtung verwenden. Ein einzelner Schließkontakt meldet beim Öffnen bereits das Verlassen der Endlage. Die Öffnungsdauer ist deshalb geschätzt. Den Knopf mindestens 85 % weit ziehen und loslassen. Nur bei freier Sicht bedienen. Auch „Stopp“ sendet einen Impuls und kann ein bereits stehendes Tor in Bewegung setzen.

Unter **Sicherheit** im Optionsdialog legt `night_hour` den Beginn der Nacht bis 6 Uhr fest. `aliases` ordnet Raumkürzeln Namen zu, `names` benennt Sensoren per ID um und `hidden` blendet Kontakte in der Übersicht aus. Beispiel

```json
{"night_hour":22,"aliases":{"KZ":"Kinderzimmer"},"names":{"binary_sensor.terrasse":"Terrasse"},"hidden":[]}
```


### Lokales Profil

Optional verknüpft `speakerActivities` die Entitäts-ID eines unter `onlineSpeakers` eingetragenen Sonos-Players mit dem exakten Namen einer SofaBaton-Aktivität. Nur eine eindeutige Aktivität wird verwendet. Für die native Spotify-Warteschlange auf Sonos enthält `nativeSpotify` die Felder `username` (Music-Assistant-Benutzername) und `serial` (positive Sonos-Dienstnummer). Die Zuordnung gilt nur für den verknüpften HA-Eigentümer. Ohne Zuordnung bleibt dieser Zugriff gesperrt.

Die Integration liest beim Laden optional `/config/haus-panel-private.json` und liefert die Zuordnungen über die HA-Panelkonfiguration an angemeldete Benutzer. Keine Zugangsdaten eintragen. Das Profil separat im HA-Backup sichern. Nach Änderungen die Integration neu laden und das Panel aktualisieren. Ohne diese Datei bleibt der alte, öffentlich lesbare Pfad unter `www` als Rückfall erhalten. Nach der Migration die alte Datei aus `www` entfernen.

```json
{
  "childRooms": {"beispiel": "climate.beispiel"},
  "queuePlayers": ["media_player.beispiel"],
  "roomAliases": {"BE": "Beispiel"},
  "lighting": {"aliases": {}, "order": [], "deviceOrder": []}
}
```

Die Reihenfolge in `queuePlayers` muss mit dem Sonos-Helfer übereinstimmen. Der aktualisierte Helfer liest dieselbe private Datei. Die Zimmeransicht ersetzt keine HA-Berechtigungen.

`temperatures` ordnet Bereichs-IDs Temperatursensoren zu. `speakers` enthält die zwei Media-Player in der Reihenfolge Gruppenleitung und zweiter Player. `areas` bildet die beiden Entitäten auf Bereichs-IDs ab. Bei konfiguriertem HAUS-OPS-Radioschalter kann `favorite` eine lokale Sonos-Favoriten-ID für den direkten Gruppenstart mit 8 % angeben. Die Gruppenlautstärke verschiebt beide Pegel um denselben Betrag. Die Raumansicht startet bei Übereinstimmung des Vornamens mit dem Raumnamen im persönlichen Raum, ansonsten im Wohnzimmer.

Das Wetterblatt fragt tägliche HA-Vorhersagen ab. Nur bei `extendForecast: true` und fehlenden Tagen sendet es den auf zwei Nachkommastellen gerundeten HA-Standort an [Open-Meteo](https://open-meteo.com/) und ergänzt die Lücken.

### Klimaanlagen

Die Schneeflocke in Puls und die Klimakachel im Raum öffnen das Glas-Blatt. Klassische Heizkörper bleiben separat. In den Integrationsoptionen lassen sich die gewünschten Klimaanlagen auswählen. „Sensoren je Klimaanlage zuordnen“ zeigt im nächsten Schritt pro Gerät die optionalen Felder für Raum, Leistung, Gesamt- und Tagesverbrauch, Außentemperatur, Feuchte und Einschaltzeitplan. Bei mehreren Integrationen für dieselbe Anlage nur einen Regler auswählen.

Das Blatt verwendet die von der Anlage gemeldeten Betriebsarten und Schrittweiten. Temperaturänderungen werden standardmäßig 800 ms gesammelt. Die Integration speichert den letzten bestätigten Betrieb in Home Assistant. Sie führt beim Start keine Schaltbefehle aus. Ohne vorherigen Betrieb bleibt der Schnellstart ausgeblendet. Eine Restdauer erscheint ab drei verwertbaren Phasen mit gemeldetem Heiz- oder Kühlbetrieb innerhalb der letzten 14 Tage. Ein Plan erscheint nur mit bekanntem nächsten Termin. Die Wochenbilanz nutzt die lokale Zeitzone und verfügbare Recorder-Statistiken ab Montag. Leistungsstatistiken ohne Energiezähler liefern Näherungswerte.

Für die isolierte Demo lässt sich neben `demo: true` die Option `demoMode` auf `heat`, `cool` oder `off` setzen. Alle drei Varianten zeigen dieselbe simulierte Wohnzimmeranlage.

### Hauslüftung mit HAUS-OPS

Im lokalen Profil `/config/haus-panel-private.json` enthält `ventilation` die Stufenrückmeldung `voltage` (number), die fünf `buttons` (input_button für 0, 80, 150, 175 und 230 V in dieser Reihenfolge) und `timer` (Timer-Helfer). Optional sind `humidity`, `humidityName`, `co2`, `filter` und `plan`. Ohne CO₂-Zuordnung verwendet der Vorschlag den höchsten steigenden Raumwert. Sensoren, Schwelle und Dauer sind in den Optionen einstellbar.

Das Lüfterrad im Puls und „Weitere Bereiche → Lüftung“ öffnen die zentrale Steuerung. Max bleibt aktiv, Turbo nutzt die vorhandene HAUS-OPS-Automation für Stoßlüftung und Rückkehr zur Grundstufe. Nur einen Timer wählen, der diese Automation steuert. Für laufende Timer die Wiederherstellung beim Start von Home Assistant am Helfer aktivieren. Der Ring stellt die Dauer in Fünf-Minuten-Schritten ein. Die Mitte schaltet aus oder auf Normal. Separat vorhandene Raumventilatoren bleiben unabhängig.

Für eine Simulation im Demomodus `demoVent` auf `running`, `suggestion` oder `offline` setzen.

### Luftqualität im Hüttchen

Der Luftkreis auf Puls öffnet `/haus/luft`. „Jetzt“ zeigt den höchsten Teilindex im Haus, „Räume“ sortiert nach Handlungsbedarf und „Verlauf“ zeigt 24 Stunden in Fünf-Minuten-Intervallen sowie sieben Kalendertage mit Stundenwerten. Ein Tipp auf die Klimazeile eines Raums öffnet dessen Verlauf. Ein langer Druck auf eine Raumkachel öffnet die verfügbare Lüftungssteuerung. Die Lasche oben im Dialog lässt sich nach unten ziehen.

Das Panel liest die Zuordnungen und Stützstellen aus HAUS-OPS. Bei HAUS-OPS gehört der Grenzwert selbst noch zur niedrigeren Stufe. Die explizite Wahl eines Indexsensors ersetzt den berechneten Gesamtwert. Die Außenluft wird nach der in HAUS-OPS eingestellten europäischen oder US-Skala bewertet. Die Empfehlung für eine konkrete CO₂-Absenkung setzt mindestens drei unabhängige Ereignisse mit Messdaten in den letzten 24 Stunden voraus. Sie ist eine Schätzung, aus dem Wochenmuster wird keine Automation erstellt.

In den Integrationsoptionen lassen sich der Indexsensor, Außen-AQI, Außentemperatur, Raumauswahl, Empfehlungen und Puls-Hinweise einstellen. Das optionale Objekt „Luftqualität · Anpassungen“ akzeptiert folgende Felder. Ein leeres Objekt behält die Haus-Ops-Vorgaben bei.

- `source` mit `maximum` zeigt je Schadstoff den höchsten Messwert im Haus. Das ist die Voreinstellung. Mit `lead` werden nur die Sensoren des Leitraums angezeigt.
- `points` enthält pro Schlüssel `co2`, `pm25`, `pm10` oder `voc` sechs aufsteigende Stützstellen.
- `levels` enthält vier aufsteigende Indexgrenzen zwischen 0 und 250.
- `outdoorScale` mit `eu` oder `us` überschreibt die automatische Erkennung.

Die Energie- und Luftverläufe werden erst beim Öffnen der jeweiligen Seite abgefragt. Für einen lokalen Mobiltest mit Playwright Core und installiertem WebKit dient `node tests/air-mobile.cjs`. Der Test verwendet nur simulierte Geräte.

### Mediaplayer

Die Auswahl unter **Lautsprecher** legt die Reihenfolge im Mischpult fest. Ohne Auswahl verwendet das Panel die erkannten Geräte. Die Gruppe folgt den von HA gemeldeten Mitgliedern. „Alle“ verschiebt die Lautstärken um denselben Betrag, bis ein Gerät seine Grenze erreicht. Die Obergrenze gilt für Änderungen aus dem Panel.

Unter **Mediaplayer** lassen sich diese Optionen setzen.

```yaml
max_volume: 60
cover_colors: true
timer_steps: [15, 30, 45, 60, 90]
```

Ohne eigene Liste lädt der Player die Sonos-Favoriten beim Öffnen und verwendet ersatzweise die Quellen des Geräts. Optional ersetzt eine Liste die automatische Auswahl. Verwende die tatsächlichen Quellen oder Favoriten-IDs des Geräts.

```yaml
favorites:
  - title: Radio
    source: TuneIn
  - title: Morgenmix
    media_class: playlist
    media_content_type: favorite_item_id
    media_content_id: FV:2/17
```

Der Schlaf-Timer läuft auf Sonos. Das Panel merkt sich die Endzeit für im Panel gesetzte Timer. Änderungen aus anderen Apps können deshalb von der Anzeige abweichen. Nach dem Update der Python-Dateien wird die neue Option samt zentralem Timer-Speicher beim nächsten HA-Neustart aktiv.

## Party-Modus

Beide Panels verwenden den Auswahlhelfer **Home-Status** mit der ID `input_select.home_status` und den Optionen Zuhause, Schlafen, Unterwegs, Urlaub und Party. Bei einem vorhandenen Helfer genügt es, Party hinzuzufügen.

**Achtung** – Party pausiert auch rote Alarme. Hüttchen blendet gelbe und rote Hinweise sowie die Morgen- und Nachtkarten aus. HAUS-OPS pausiert Alarmanzeigen, Alarmtöne und die eigenen Alarm-Pushs. Sensoren und unabhängige Automationen laufen weiter. Der Modus quittiert keine Alarme. Nach dem Wechsel in einen anderen Status können noch aktive Alarme wieder erscheinen.

Optional beendet die [Morgenautomation](docs/party.yaml) Party unabhängig von den Rollos um 10 Uhr, am Wochenende um 11 Uhr. Sie setzt nur den Status auf Zuhause. Bei einer bestehenden Automation ist kein weiterer Import nötig.
