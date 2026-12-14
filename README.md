# Copy That

Copy That importiert Fotos, Videos und Tonaufnahmen von Speicherkarten oder anderen Ordnern. Vor der Übertragung siehst du, was neu ist, wohin jede Datei kommt und wie viel Platz du brauchst.

**Windows x64** · Deutsche Oberfläche · [MIT-Lizenz](LICENSE)

Lade unter **Releases** die Datei `Copy-That-Setup-6.1.0-x64.exe` herunter und öffne sie, um Copy That zu installieren.

![Importvorschau mit sechs neuen Dateien, zwei vorhandenen Aufnahmen und drei ausgelassenen Video-Vorschaubildern](docs/import.png)

## Erster Import

1. Wähle die Speicherkarte als **Quelle** und einen getrennten Ordner als **Ziel**.
2. Unter **Importoptionen** kannst du die Dateitypen und die Zielstruktur festlegen. Du kannst nach Datum oder nach Medientyp und Datum sortieren, die Ordnerstruktur der Karte übernehmen oder alles direkt im Ziel ablegen. Für die Datumsordner zählt das Änderungsdatum der Datei.
3. Klicke auf **Vorschau erstellen**. Prüfe die Zielordner und die als vorhanden markierten Dateien.
4. Starte den Import mit **Kopieren** oder **Verschieben**. Der Fortschrittsbalken zeigt auch bei einer einzelnen großen Videodatei, wie viele Bytes bereits geschrieben wurden.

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

Unter Windows erzeugt `npm run electron:build:win` den Installer in `dist-electron/`. Die Konfiguration enthält auch ein macOS-Buildziel. Version 6.1.0 wurde unter Windows getestet.

## Mitmachen

Fehlerberichte und Pull Requests sind willkommen. Wenn ein Vorschaubild falsch erkannt wird, helfen das Kameramodell, die Ordnerstruktur und ein Beispiel für das Dateinamenpaar. Dafür reichen anonymisierte Namen.

## Lizenz

Copyright © 2026 leupsi.com. Copy That steht unter der [MIT-Lizenz](LICENSE).
