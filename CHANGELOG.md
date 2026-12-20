## v0.11.0 · Party-Modus und Tagebuch

- Im Haus-Puls pausiert „Party“ gelbe und rote Hinweise, Alarmtöne, Sirenenanimation und die Karten für „Gute Nacht“ und „Guten Morgen“. Alarme bleiben unquittiert.
- Für die gemeinsame Pause inklusive Push auch HAUS-OPS auf 1.6.93 aktualisieren. Beim Auswahlhelfer Home-Status die Option „Party“ ergänzen. Die optionale Morgenautomation liegt unter `docs/party.yaml`.
- „Akku niedrig“ erscheint erst unter 15 %. Der Kabelhinweis entfällt. Bei schlafendem Fahrzeug bleibt die Akkuwarnung im Fahrzeugmonitor aus.
- Das Tagebuch nutzt zusätzliche Tagesthemen und getrennte Aufgaben für Einträge und Gedanken.

Nach der Aktualisierung Home Assistant neu starten und das Panel neu laden.

## v0.10.0 · TV und schneller Garagenzugriff

**TV** öffnet die virtuelle Fernbedienung von SofaBaton X direkt über Hüttchen. Der Knopf sitzt in der festen Leiste rechts neben Energie. Voraussetzung ist die installierte SofaBaton-X-Integration mit freigegebenem Panel. Im Kindermodus bleibt die Fernbedienung ausgeblendet.

**Die Garage ist bereits beim Laden bedienbar**, sobald Home Assistant verbunden ist und die autorisierte Zuordnung für den Impulsantrieb vorliegt. Der Regler wartet nicht auf die Raumübersicht. Eine laufende Fahrt und das Zeitfenster für Stopp bleiben beim Wechsel zu Haus-Puls erhalten. Nur Leseabfragen werden automatisch wiederholt. Ein Stopp-Impuls kann ein bereits stehendes Tor in Bewegung setzen.

### Weitere Änderungen

- Hüttchen wiederholt fehlgeschlagene Startabfragen und begrenzt die Wartezeit für Zusatzdaten.
- Die Morgenroutine ist samstags und sonntags bis 11 Uhr verfügbar, montags bis freitags bis 10 Uhr.
- Die Musikbibliothek bietet Künstleransichten, Musikvorschläge und das Speichern von Spotify-Lieblingssongs.
- Hüttchen reagiert auf Musik, Feiertage und besondere Anlässe.

### Update über HACS

Hüttchen aktualisieren, Home Assistant Core einmal neu starten und das Panel neu öffnen. Für die manuelle Installation ist `haus_panel.zip` das Integrationspaket. Individuelle Zuordnungen für SofaBaton-Aktivitäten und die native Sonos-Warteschlange bleiben im privaten HA-Profil. [Einrichtung und Optionen](https://github.com/gwmpvv5948-dot/haus-panel/blob/v0.10.0/README.md#lokales-profil)

## v0.9.0 · Persönliches Spotify und Hüttchens Alltag

Unter **Meine Musik → Spotify verbinden** führt Hüttchen durch Anmeldung, Soloist, Schlüssel und Kopplung. Der Fortschritt bleibt sichtbar. Wer die Zwischenablage im Browser nicht nutzen kann, fügt den Schlüssel manuell ein.

Die Einrichtung setzt Spotify Premium und ein mit Home Assistant verknüpftes persönliches Music-Assistant-Benutzerkonto voraus. Das Paket enthält keine persönlichen Kontozuordnungen oder Schlüssel.

<p>
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/v0.9.0/docs/v0.9.0/puls.jpg" width="31%" alt="Haus-Puls im Demomodus">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/v0.9.0/docs/v0.9.0/spotify.jpg" width="31%" alt="Persönliches Spotify verbinden">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/v0.9.0/docs/v0.9.0/soloist.jpg" width="31%" alt="Soloist-Schlüssel übernehmen oder manuell einfügen">
</p>

### Weitere Änderungen seit v0.8.1

- Hüttchen führt ein gemeinsames Tagebuch und zeigt gemeinsame Hinweise im Haus-Puls.
- Die Musiksteuerung unterstützt die Sonos-Warteschlange und die persönliche Bibliothek.
- Bei ruhendem Fahrzeug zeigen Türen und Fenster den letzten bekannten Zustand mit Uhrzeit, sofern verfügbar.
- Die Öffnungsdauer der Garage lässt sich im lokalen Profil festlegen.

### Aktualisierung

In HACS **Hüttchen** aktualisieren, Home Assistant Core neu starten und das Panel neu laden. Wer bisher ein Profil unter `/config/www/haus-panel-profile.json` verwendet, kann es nach `/config/haus-panel-private.json` verschieben. Die alte Datei unter `www` bleibt sonst öffentlich abrufbar. Die neue Datei separat mit Home Assistant sichern.

## v0.8.1

- Lokaler Testmodus für Stimmungen, Bedürfnisse, Animationen und Zeitsprünge unter „Hüttchens Alltag“.

## v0.8.0

- Hüttchens Alltag zeigt die gemeinsame Stimmung, Beschäftigung und Bedürfnisse aller Geräte. Waagerechtes Streicheln im ruhigen Puls erhöht die Zuneigung.
- Home Assistant speichert den Zustand und berücksichtigt die gemeinsame Nachtruhe sowie optional die Raumtemperatur.

## v0.7.2

- Frunk und Kofferraum zeigen bei schlafendem oder nicht erreichbarem Fahrzeug den zuletzt bestätigten Zustand. Offline-Daten erzeugen keine neuen Klappenwarnungen.

## v0.7.0

- Hauslüftung aus HAUS-OPS mit Timer-Ring, vier Leistungsstufen, Luftwerten und CO₂-Empfehlungen im Puls.

## v0.6.1

- Leuchten können im lokalen Profil einem Raum zugeordnet werden. Temperatur, Feuchte und CO₂ lassen sich einzeln je Raum festlegen.

## v0.6.0

- Eigenes Glas-Blatt für Klimaanlagen mit Temperaturlineal, Luftstrom, Modus, Lüfter, Lamellen und Voreinstellungen. Die Heizungssteuerung bleibt getrennt.
- Letzten Betrieb je Anlage speichern, aktuelle Leistung und Verbrauch anzeigen. Optionale Restdauer aus mindestens drei gemessenen Heiz- oder Kühlphasen.
- Neue Integrationsoptionen und Gerätespeicher. Nach der Installation Home Assistant Core neu starten.

## v0.5.3

- Unter „Weitere Bereiche“ zeigt Wasser die Daten des Wassermanagers mit Tages- und Jahresverbrauch, Prognose, Zählerstand und Ablesezeit.
- Zählerkurve für heute und antippbare Tagesbalken für 14 Tage. Fehlende Tageswerte sind schraffiert.

## v0.5.2

- Tipp auf die Temperatur öffnet das Raumklima mit CO₂-Bogen, Messorten und interaktiven Verläufen für Temperatur, Luftfeuchtigkeit und CO₂.
- Der Verlauf zeigt 15-Minuten-Mittel oder sieben 24-Stunden-Mittel sowie die gemessenen Extremwerte.

## v0.5.1

- Größere Prozentanzeige im Mini-Player. Die Lautstärke folgt dem Regler beim Ziehen. Rückgängig stellt die ursprünglichen Einzelwerte der Gruppe wieder her.


## v0.5.0

- Persönliche Raumwahl, seitliche Kartenanimation, Jalousiesymbole und fester Grundriss-Button mit kompakter Etagenansicht.
- Radio im Puls mit gemeinsamem Lautstärkeregler und größeren Tasten für den Titelwechsel.
- Wetterblatt mit bis zu zehn Tagen, optionaler Open-Meteo-Ergänzung und lokalen Temperaturzuordnungen.

## v0.4.6

- Rechte Scrollbalken im HA-Dokument und in den mobilen Panelansichten ausblenden. Inhalte bleiben scrollbar.

## v0.4.5

- Der lokale Direktmodus bietet unabhängig vom Torkontakt einen Impulsschieber mit 50 % Mindestweg der gesamten Breite. Nach einem Impuls erscheint Stopp für acht Sekunden. Nach Stopp erscheint sofort wieder der Schieber. Die Impulssperre dauert eine Sekunde.

## v0.4.4

- Automatische Alarmauswahl ergänzt die HAUS-OPS-Liste um weitere gelbe HA-Alarme, etwa für die Waschmaschine. Manuelle Auswahl bleibt erhalten.

## v0.4.3

- Lokal wählbare direkte Bedienung nach vollständigem Schieben ohne Sichtbestätigungsdialog.

## v0.4.2

- Automatische Umschaltung auf einen lokal zugeordneten MQTT-Torkontakt mit frischer Gegenmessung und erneuter Prüfung vor dem Impuls.
- Für den lokal zugeordneten Impulsantrieb gibt es während der geschätzten Fahrt nach Relais-Rückstellung einen einmaligen Stopp-Impuls ohne Rückfrage.

## v0.4.1

- Bei fehlender Rückmeldung zeigt die Garage den letzten bekannten Zustand mit Zeitangabe. Der Schieber bleibt bis zur Live-Rückmeldung gesperrt.

## v0.4.0

- Garagen-Pille direkt unter dem Hausstatus und heutiger Torverlauf unter Sicherheit
- Zeitvorschläge aus dem Torverlauf ohne Annäherungs- oder Anwesenheitssensoren
- Fahrzeitanzeige, optionale Lernfunktion, Offen- und Verbindungswarnungen
- Impulstaster erfordern weiterhin eine Sichtbestätigung vor dem Schließen
- Neue Optionen nach einmaligem Neustart von Home Assistant Core

## v0.3.7

- „Räume“ öffnet das Wohnzimmer, gefolgt von Esszimmer und Küche. Bad bleibt in der Geräteüberwachung erhalten und entfällt in der Raumauswahl.

## v0.3.6

- Einheitliche Kartentitel, Unterzeilen und Bedienelemente im Puls. Die größenabhängige Rolloschrift gilt wieder nur für Rollos.

## v0.3.5

- Garagenkarte wechselt zwischen Öffnen und Schließen. Impulsantriebe erfordern zum Schließen eine zusätzliche Sichtbestätigung.

## v0.3.4

- Dauerhafte Garagenkarte im Puls und Torstatus unter Sicherheit
- Schieberegler mit 85 % Schwelle, optionaler Bestätigung und Stopp bei unterstützten Antrieben
- Kontext für Annäherung, Ankunft, Bewegung, Störung und einstellbare Offen-Warnung
- Rollos zeigen an den Endpositionen „Geschlossen“ und „Offen“

## v0.3.3

- Rollos direkt vertikal ziehen wie Lampen. Tippen bleibt ohne Wirkung. Der Regler zeigt den geöffneten Anteil in Prozent.

## v0.3.2

- Rollokacheln nur per Regler bedienen. Ein kurzer Tipp verändert die Position nicht.

## v0.3.1

- Puls mit „Alles fein“, Garagentor per Sekunde Halten und Szenen-Icons
- Bestätigte Routinen ausblenden und morgens den HAUS-OPS-Radio-Shortcut verwenden
- Raumwechsel per Wischgeste oder Pfeiltaste, Mini-Player für Musikkacheln
- Lichtschaltung und Solltemperatur fünf Sekunden lang rückgängig machen

## v0.3.0

- Statusabhängige Hinweise mit Prioritäten und gemeinsamen Aktionen für Licht, Medien und Lüftung
- Bewegungsmelder und Hauswasserzähler berücksichtigen
- Keine wiederholte Ausblendanimation der Morgen- und Nachtkarte bei Live-Updates

## v0.2.9

- Gemeinsamen Home-Status im Haus-Puls auswählen und mit den Morgen- und Nachtroutinen setzen
- Bei „Zuhause“ den Hinweis für den Riegelkontakt ausblenden, ohne den Sicherheitsstand zu ändern

## v0.2.8

- Scrollleisten im gesamten Haus Panel ausblenden, auch im aufgeklappten Raumraster. Die Inhalte bleiben scrollbar.

## v0.2.7

- Zeitabhängige Morgen- und Nachtroutine mit manueller Bestätigung im Haus-Puls
- Nur Küchen- und Terrassenrollo, gezielte Lichtauswahl und Rückmeldung der Gerätezustände

## v0.2.6

- Dimmbare Lampen direkt durch vertikales Ziehen regeln. Seitliche Gesten ändern die Helligkeit nicht.

## v0.2.5

- Geräte erst nach 250 ms Halten regeln, Ziehen fünf Sekunden lang rückgängig machen
- Raumleiste und anpassbares Raster mit aufklappbaren Geräten
- Ist- und Solltemperatur mit Halbschritten, gebündelter Übertragung und Drehregler

## v0.2.4

- Eigener iPhone-Startpunkt mit Haus-Symbol und direktem Aufruf von /haus im Web-App-Modus

## v0.2.3

- Mobile Ansicht am Bildschirm verankern und Ziehen über die Scrollgrenzen abfangen
- Das Home Assistant-Menü auf schmalen Bildschirmen über Puls → Weitere Bereiche öffnen

## v0.2.2

- Puls, Räume und Energie bleiben am unteren Bildschirmrand. Nur die Inhalte scrollen.

## v0.2.1

- Geräte, Räume und Zugangskontakte aus HAUS-OPS übernehmen
- Offline-Hinweise im Haus-Puls auf Sicherheitsgeräte begrenzen, wenn die HAUS-OPS-Geräteauswahl aktiv ist
- Live-Leistungen aus dem Strommanager einschließlich Vorzeichen, Wallbox und Aktualitätsprüfung verwenden

## v0.2.0

- Gelbe Warnungen und rote Alarme aus HAUS-OPS im Haus-Puls mit Ursachen und Vorrang für Rot
- Quittieren durch 1,2 Sekunden Halten, lokale Stummschaltung für 30 Minuten und optionale Signaltöne
- Automatische Zuordnung, manuelle HA-Selektoren und interaktive Alarmbeispiele in der Demo

## v0.1.0

Erste Ausgabe von Haus Panel für Home Assistant.

- Einrichtung und Geräteauswahl direkt in Home Assistant
- Haus-Puls, Raumsteuerung, Grundriss und Energiefluss mit Jahresansicht
- Deutsche und englische Oberfläche, Demo und Leistungsmodus
