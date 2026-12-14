# Copy That

[English](README.md) · **Deutsch**

Copy That importiert Fotos, Videos und Tonaufnahmen von Speicherkarten oder anderen Ordnern. Vor der Übertragung siehst du, was neu ist, wohin jede Datei kommt und wie viel Platz du brauchst.

**Windows x64** · Englisch und Deutsch · [MIT-Lizenz](LICENSE)

**[Copy That 6.2.0 für Windows herunterladen](https://github.com/Leupsi/copy-that/releases/download/v6.2.0/Copy-That-Setup-6.2.0-x64.exe)** · [Versionshinweise und SHA-256-Prüfsumme](https://github.com/Leupsi/copy-that/releases/tag/v6.2.0)

![Importvorschau mit sechs neuen Dateien, zwei vorhandenen Aufnahmen und drei ausgelassenen Video-Vorschaubildern](docs/import-de.png)

## Sprache auswählen

Copy That startet auf Englisch. Wähle oben rechts **DE** für Deutsch oder **EN** für Englisch. Die App merkt sich deine Wahl für den nächsten Start.

## Erster Import

1. Wähle die Speicherkarte als **Quelle** und einen getrennten Ordner als **Ziel**.
2. Unter **Importoptionen** kannst du die Dateitypen und die Zielstruktur festlegen. Du kannst nach Datum oder nach Medientyp und Datum sortieren, die Ordnerstruktur der Karte übernehmen oder alles direkt im Ziel ablegen. Für die Datumsordner zählt das Änderungsdatum der Datei.
3. Klicke auf **Vorschau erstellen**. Prüfe die Zielordner und die als vorhanden markierten Dateien.
4. Starte den Import mit **Kopieren** oder **Verschieben**. Der Fortschrittsbalken zeigt auch bei einer einzelnen großen Videodatei, wie viele Bytes bereits geschrieben wurden.

Bei **Typ und Datum** verwendet Copy That vorhandene Ordner namens `Fotos` oder `Photos` auch nach einem Sprachwechsel weiter.

Beim **Verschieben** entfernt Copy That jede erfolgreich übertragene Datei aus der Quelle. Bei einem Abbruch bleiben abgeschlossene Übertragungen erhalten. Die laufende Teilkopie wird aufgeräumt. Für einen neuen Versuch kannst du die Vorschau erneut erstellen.

## Welche Dateien überspringt Copy That?

**Video-Vorschaubilder.** Manche Kameras legen zu einem Video wie `C0042.MP4` ein kleines JPEG ab. Copy That erkennt typische Namensmuster, Kameraordner wie `THMBNL` und kleine JPEGs mit passendem Videonamen. Die Vorschau zeigt die Anzahl der ausgelassenen Bilder. Falls du ein solches Bild brauchst, aktiviere **Video-Vorschaubilder mitnehmen** und erstelle die Vorschau erneut.

**Vorhandene Dateien.** Stimmen Zielpfad und Dateigröße überein, gilt die Datei als vorhanden. Der Scan vergleicht den Dateiinhalt dabei nicht. Bei gleichem Namen und abweichender Größe erhält die neue Datei einen Zusatz wie `(2)`.

## Aus dem Quellcode starten

Für die Entwicklung brauchst du Node.js 22 oder neuer und npm. Führe die folgenden Befehle im Projektordner aus.

```sh
npm ci
npm test
npm run build
npx electron .
```

`npm run dev` startet eine Browser-Demo mit Beispieldaten. Für den Zugriff auf lokale Ordner verwendest du die Electron-App.

Unter Windows erzeugt `npm run electron:build:win` den Installer in `dist-electron/`. Die Konfiguration enthält auch ein macOS-Buildziel. Version 6.2.0 wurde unter Windows getestet.

## Mitmachen

[Fehlerberichte](https://github.com/Leupsi/copy-that/issues) und Pull Requests sind willkommen. Wenn ein Vorschaubild falsch erkannt wird, helfen das Kameramodell, die Ordnerstruktur und ein Beispiel für das Dateinamenpaar. Dafür reichen anonymisierte Namen.

## Lizenz

Copyright © 2026 leupsi.com. Copy That steht unter der [MIT-Lizenz](LICENSE).
