# Haus Panel

Ein eigenes Panel für Home Assistant ab **2025.1**. Haus-Puls zeigt offene Hinweise, der Raum-Stapel steuert Geräte direkt auf den Kacheln und der Energiefluss zeigt Erzeugung und Verbrauch. Das Panel verwendet die Anmeldung und Rechte von Home Assistant. Es braucht keinen separaten Token und keinen YAML-Eintrag.

<p>
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/puls.png" width="31%" alt="Haus-Puls mit offener Haustür und Sonos">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/raeume.png" width="31%" alt="Licht, Rollo und Heizung im Wohnzimmer">
<img src="https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/energie.png" width="31%" alt="Energiefluss und Tagesertrag">
</p>

## Installation über HACS

1. In HACS unter **⋮ → Benutzerdefinierte Repositories** die URL `https://github.com/gwmpvv5948-dot/haus-panel` mit Typ **Integration** eintragen.
2. **Haus Panel** suchen und herunterladen.
3. Home Assistant neu starten.
4. Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **Haus Panel** suchen. Titel, Symbol, Pfad und Zugriff wählen.
5. Über **Konfigurieren** Bereiche, Geräte und Szenen auswählen. Zum Ausprobieren **Demo** einschalten. In der Demo bleiben alle Aktionen lokal. Außerhalb der Demo werden echte Geräte gesteuert.

**Manuell** das [Release-Archiv](https://github.com/gwmpvv5948-dot/haus-panel/releases/latest/download/haus_panel.zip) direkt nach `/config/custom_components/haus_panel/` entpacken. Die Datei `manifest.json` muss unmittelbar darin liegen. Alternativ den Ordner `custom_components/haus_panel` aus dem Quellcode des Releases kopieren. Dann ab Schritt 3 fortfahren.

**Updates** über HACS → Aktualisieren installieren und Home Assistant neu starten. Die Integration versieht das Frontend automatisch mit der installierten Versionsnummer.

## Bedienung

In der Companion-App oder im Browser über die Seitenleiste **Haus** öffnen. Für ein Wanddisplay den gewählten Pfad (standardmäßig `/haus`) im Kiosk-Modus aufrufen. Ab 900 px verfügbarer Panelbreite erscheinen Puls und Räume nebeneinander. Der Leistungsmodus verzichtet auf Hintergrundunschärfe im Glas.

- **Licht** antippen zum Schalten, senkrecht ziehen zum Dimmen, lange drücken für Farbe und Details. Rollos senkrecht und Heizung waagerecht ziehen. Zwischen den Kacheln scrollen. Waagerecht über die Karte wischen zum Raumwechsel.
- **Grundriss** über das Symbol im Raumkopf oder Zusammenziehen mit zwei Fingern öffnen. Optional eine SVG mit `viewBox` unter `/config/www/` ablegen. Pfade, Rechtecke oder Polygone ohne Transformationen erhalten die jeweilige Bereichs-ID als `id`. Die Datei ist über `/local/` öffentlich erreichbar. Nur schematische, unkritische Pläne verwenden.
- **Tastatur** mit Tab navigieren, mit Pfeiltasten regeln und mit Leertaste schalten. F2 öffnet Details. Beim Verriegeln den Regler über 80 % bewegen und per Eingabe bestätigen.
- **Haus sichern** verriegelt ausgewählte Schlösser und schaltet die erfassten Lichter aus. Vor der ersten Verwendung die Sicherheitsauswahl prüfen. Für Benachrichtigungen bei geschlossener App eigene HA-Automationen mit der Companion-App verwenden.

![Wanddisplay im Demo-Modus](https://raw.githubusercontent.com/gwmpvv5948-dot/haus-panel/main/docs/wand.png)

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
