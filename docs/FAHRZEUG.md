# Fahrzeug

Unter „Weitere Bereiche → Fahrzeug“ oder `/haus/auto` öffnet sich die Fahrzeugseite. Puls zeigt rechts den Akkustand des ausgewählten Fahrzeugs. Der letzte gültige Wert wird im Browser je Nutzer und Fahrzeug gespeichert und bei fehlenden Live-Daten mit „Zuletzt“ gekennzeichnet. Im Schlafmodus sind die Fahrzeugbedienelemente bis auf „Aufwecken“ deaktiviert. Hinweise zu offenen Fenstern, Klappen, Schloss, Reifendruck oder niedrigem Akkustand erscheinen unabhängig davon.

Die Seite verwendet die Zustände und Aktionen von [Tesla Fleet in Home Assistant](https://www.home-assistant.io/integrations/tesla_fleet/). Im Reiter Fahrzeug erscheint ein statisches X-Ray-Bild (1600 × 620 Pixel) aus HAUS-OPS. Der Reiter Laden enthält keine Fahrzeuggrafik. Die Geometrie des [Tesla Model 3 (2018) von Ameer Studio](https://sketchfab.com/3d-models/tesla-2018-model-3-5ef9b845aaf44203b6d04e2c677e444f) wurde für die X-Ray-Darstellung angepasst, Akku und Antrieb sind schematisch. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Einstellungen

Unter „Haus Panel → Konfigurieren“ bestimmt die Reihenfolge der ausgewählten Tesla-Fleet-Geräte die Reihenfolge im Panel. Eine leere Auswahl aktiviert die automatische Erkennung. Die weiteren Einstellungen sind ein Objekt. Ersetze die Geräte-ID durch die ID aus der Home-Assistant-Geräteseite und die Beispiele durch deine Entitäten.

```yaml
home_only: true
pressure_min: 2.5
pressure_delta: 0.3
assignments:
  DEINE_GERAETE_ID:
    today: sensor.auto_heute_geladen
    departure: sensor.auto_abfahrt
    battery: sensor.auto_akku
```

Mit `home_only` erlaubt das Panel Entriegeln sowie das Öffnen von Frunk und Kofferraum nur bei Trackerzustand `home`. Die Einstellung betrifft nur dieses Panel. Für die Druckwerte gilt bar. Eine leere Zuordnung lässt die automatische Auswahl bestehen. Ein einzelner Wert `null` blendet die betreffende Funktion aus.

| Bereich | Schlüssel |
| --- | --- |
| Laden | battery, range, status, power, amps, volts, phases, minutes, energy, today, limit, current, charge, port, cable, cableType, plug |
| Klima | climate, inside, outside, seat0 bis seat4 (vorne links, rechts, hinten links, Mitte, rechts), defrost, departure |
| Fahrzeug | doors, door0 bis door3, win0 bis win3 (VL, VR, HL, HR), frunk, trunk, windows, fl, fr, rl, rr, odo, software, version, sentry, horn, blink, wake, location, gear, speed, online |

Die Entitäten gehören zum gewählten Tesla-Fleet-Gerät. Für today, departure, phases und online sind auch externe Sensoren möglich. Ohne Tageszähler zeigt das Panel die Energie des aktuellen Ladevorgangs. Ein binärer Verbindungsstatus mit Wert off wird als Schlafzustand interpretiert. Ein eigener Statussensor kann Schlaf und Offlinezustand unterscheiden.

Zum Entriegeln das Schloss mindestens 85 % nach rechts ziehen und loslassen. Für Frunk oder Kofferraum die Taste eine Sekunde halten und loslassen. Beim Wechsel zu einem anderen Fahrzeug werden noch nicht gesendete Befehle beim Ausführen verworfen. Die Begrenzung auf einen Befehl pro Sekunde gilt innerhalb der geöffneten Panel-Instanz.

Aufwecken erfordert 1,2 Sekunden Halten und Loslassen. Das Panel verwirft andere Fahrzeugbefehle, solange der Status nicht online ist. Es führt sie nach dem Aufwecken nicht nachträglich aus.
