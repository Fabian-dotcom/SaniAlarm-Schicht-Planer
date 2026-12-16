# Merge-Anleitung: desktop-webapp → main

Der `desktop-webapp`-Branch hat den kompletten aktuellen Stand (alle Releases bis
v4.10.0). `main` zeigt noch auf den alten Android-Stand. So überträgst du alles:

## Variante A – Komplett übernehmen (empfohlen)

Da `main` der alte Android-Stand ist und die Web-App ihn vollständig ersetzt,
machst du am besten ein **Hard-Reset-Merge** (History bleibt, Inhalt = Web-App):

```bash
# 1. Auf main wechseln und aktualisieren
git checkout main
git pull origin main

# 2. Merge mit „their"-Strategie: Inhalt = desktop-webapp
git merge desktop-webapp -X theirs --allow-unrelated-histories \
  -m "Merge desktop-webapp into main: Web-App ersetzt Android-App (4.x)

- Web-App (PWA) ist die aktive Epoche, Android-Codebasis (3.x) ersetzt
- Alle Releases bis v4.10.0 enthalten: Solver-Regelwerk 2.0, Stundenpläne
  mit Sport-Slots, Klassen-Stundenplan, Wochenansicht, Berichte/Export,
  Storage 2.0 (IndexedDB + AES-GCM + Passkey)
- Historie: siehe UPDATES.md"

# 3. Konflikte: Bei --X theirs sollten wenige bleiben. Falls doch:
#    Für README.md, VERSION.json, UPDATES.md immer die desktop-webapp-Version nehmen:
git checkout --theirs README.md VERSION.json UPDATES.md index.html 2>$null
git add .

# 4. Prüfen: keine Android-Reste?
git ls-files | Select-String "app/|gradle|\.kotlin"   # sollte leer sein

# 5. Push
git push origin main
```

## Variante B – Sauberer: main neu starten (Alternative)

Wenn die Android-Historie auf main nicht gebraucht wird:

```bash
git checkout main
git reset --hard desktop-webapp          # main zeigt exakt auf den Web-App-Stand
git push origin main --force-with-lease  # force nötig, weil History ersetzt wird
```

⚠️ `--force-with-lease` überschreibt main auf GitHub – vorher prüfen, dass niemand
anderes auf main arbeitet (bei deinem Solo-Projekt unkritisch).

## Danach: Default-Branch prüfen

```bash
gh repo edit Fabian-dotcom/SaniAlarm-Schicht-Planer --default-branch main
```

GitHub → Settings → Branches: main als Default, ggf. desktop-webapp schützen oder
archivieren. Neue Issues/Releases landen dann automatisch auf main.

## Release-Assets nicht vergessen

Die Releases (v4.4.x – v4.10.0) bleiben unangetastet – sie hängen an Tags, nicht
an Branches. Nur prüfen, dass die Release-Tags auf Web-App-Commits zeigen
(geschehen in v4.5.0: „Release-Tags v4.4.3/v4.4.4 auf den Webapp-Release-Commit
umgezogen").
