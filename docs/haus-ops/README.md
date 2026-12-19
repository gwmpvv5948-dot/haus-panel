# Gelbe Warnungen gemeinsam quittieren

Beim Halten von „Quittieren“ ruft das Panel für eine HA-Warnung `alert.turn_off` auf. Alle Geräte müssen dieselbe Entität verwenden. `off` bedeutet quittiert, `idle` beendet die Episode und `on` verlangt wieder Aufmerksamkeit. „Stumm“ bleibt lokal. Der rote Quittierhelfer bleibt unabhängig.

## Kritische Innenluft

Der gemeinsame Binärsensor löst erst nach 30 Minuten durchgehend kritischer Innenluft aus. CO₂ gilt ab einschließlich 3.000 ppm als kritisch. Bei Feinstaub und VOC zählt weiterhin nur eine Überschreitung. Sobald kein Messwert mehr kritisch ist, endet die Warnung sofort und die nächste Überschreitung startet eine neue Frist. Die Wiederholung des Alerts ist davon unabhängig. Ohne zentrale Entität misst Hüttchen die Frist lokal ab der ersten beobachteten Überschreitung.

Die gemeinsame Entität ist `alert.haus_ops_luftqualitaet_gelb`. Die Konfiguration in Home Assistant ist für beide Oberflächen maßgeblich.

1. Die aufgelösten Sensorgruppen aus `airBindings` als lokale JSON-Liste mit je `key` (für CO₂ zwingend `co2`), `sensors` (priorisierte Entitäts-IDs) und `limit` (fünfter Grenzwert) an `node tools/air-alert.mjs` übergeben. Die Ausgabe ist ein HA-Paket. Bei geänderten Schwellen oder Sensoren auch das Paket aktualisieren.
2. Paket in der HA-Konfiguration einbinden. Bei abweichender registrierter ID den Bezug zum Binärsensor anpassen. Konfiguration prüfen und nach dem Laden die Warnung in Home Assistant kontrollieren.
3. Im HAUS-OPS-Repository `git apply` mit der Datei `central-air.patch` aus diesem Ordner ausführen und das aktualisierte Frontend installieren. Bei manueller Auswahl im Hüttchen den gemeinsamen Alarm der gelben Liste hinzufügen.
4. Eine aktive Warnung bleibt nach Quittierung bis zur Entwarnung sichtbar. Der zentrale Alarm hat keine eigenen Push-Empfänger. Wenn die zentrale Entität fehlt oder ausfällt, zeigen die Oberflächen wieder ihre lokal berechnete Warnung an.
