# SaniAlarm – Schichtplaner

Web-App (PWA) zur Organisation des Schulsanitätsdienstes: monatlicher Dienstplan,
Teams aus 2–3 Personen plus Springer, Morgen-Notfall-Modul, Einsatz-Log, Statistik
und Stundenpläne. Läuft komplett offline im Browser – kein Server, keine Accounts.

> Historie: Die App startete als Android-App (Kotlin, Versionen 3.x) und wurde mit
> v4.0.0 als reine Web-App weiterentwickelt. Die Android-Codebasis ist entfernt;
> die volle Geschichte steht in [UPDATES.md](UPDATES.md).

## Starten

Statische Dateien – kein Build nötig:

    # beliebig, z. B.:
    npx serve .          # oder: python -m http.server 8080

Danach `http://localhost:3000` öffnen. Für Handy-Installation (PWA) über HTTPS
bereitstellen (z. B. Netlify/GitHub Pages) – dann „Zum Startbildschirm hinzufügen".

**Handy-/Offline-Paket:** `css/`, `js/`, `icons/`, `manifest.json`, `sw.js`,
`VERSION.json` und `index.html` (oder die Einzeldatei `dist/SaniAlarm.html`)
reichen vollständig. Eigene Daten liegen in der `.saniteam`-Datei (Export/Import
in der App) bzw. – seit v4.9.2 – zusätzlich verschlüsselt im IndexedDB-Store.

## Funktionen

- **Plan-Generator**: Backtracking-Solver mit harten Regeln (Sperrtage, Krankheit,
  AUSB-Pflicht, Stundenplan „frei"/„sport") und weichen Regeln (Fairness,
  Wochenabstand, Wochentage), gelockerte Regeln werden erklärt (REG/SPR/x/y-Badges)
- **Reparaturmodus**: nur offene/konfliktbehaftete Tage neu besetzen (#80)
- **Morgen-Notfall**: Krankmeldung + Springer-Einwechseln mit regelgeprüfter
  Ersatz-Rangliste (#79)
- **Stundenpläne pro Person** (#179): Anwesend/Frei/**Sport**/Nach-Vereinbarung pro
  Stunde – Sport = nicht alarmierbar (#183); **Klassen-Stundenplan** setzt Slots für
  eine ganze Klasse (#184)
- **Regelwerk 2.0** (#180): konfigurierbares AUSB-Ziel (Standard 2), Wochenabstand
  (Standard 6 Tage, Fr→Mo über Wochenende erlaubt), Doppelbelegung als Opt-in
- **Wochenansicht mit Stundenraster** (#185): wer ist in welcher Stunde wo?
- **Ferien/Feiertage** (#102): Zeiträume setzen Tage automatisch auf Schulfrei
- **Einsatz-Log**: Soll/Ist-Erfassung mit Protokoll-Checklisten und Inventar
- **Statistik**: Belastungsverteilung, Fairness-Index, Aktivitäts-Heatmap,
  Klausurdruck, Zeugnis-PDF
- **Export**: Text, WhatsApp, PDF, PNG, **CSV** (#146), **Monatsbericht** (#139),
  **Druckansicht** (#148), `.saniteam`/`.saniplan`/`.sanilog`/`.saniblocks`

## Datenschutz (#181)

Personenbezogene Daten von Minderjährigen (Name, Klasse, Kontakt, Krankmeldungen,
Stundenpläne) sind besonders schützenswert:

- **IndexedDB-Store** (`js/store.js`) spiegelt die Daten strukturiert;
  localStorage bleibt bis zur vollständigen Migration die Quelle
- **AES-256-GCM** für sensible Bereiche (Personen, Krankmeldungen, Einsatz-Log,
  Stundenpläne, AG-Listen) – Schlüsselableitung PBKDF2 (310.000 Iterationen)
- **Entsperrung** per Passphrase oder **Passkey/Biometrie** (WebAuthn-PRF:
  Face ID / Fingerabdruck / Windows Hello) – Phase 3
- Aktivierung unter Einstellungen → „Datenschutz & Verschlüsselung"
- Der Einladungs-QR-Code enthält einen zufälligen Schlüssel im URL-Fragment; die
  Beitrittswebsite (`beitritt-website/`) verschlüsselt lokal mit AES-256-GCM

## Tests

    node tests/solver.test.js          # Solver-Regressionen
    node --test tests/                 # alle (Store, Manual-Override, Emergency-Swap …)
    node tools/version-check.js        # VERSION.json ↔ js/version.js
    node tools/build-standalone.cjs    # dist/SaniAlarm.html (Einzeldatei, offline)

## Projektstruktur

    index.html                 App-Shell (5 Tabs)
    js/core.js                 Daten, Persistenz, Regeln (ohne DOM)
    js/solver.js               Branch-and-Bound-Solver (reine Logik, testbar)
    js/store.js                Store 2.0: IndexedDB + AES-GCM (#181)
    js/screens/*.js            Ein Modul pro Tab (Dashboard, Kartei, Log, …)
    css/app.css                Design-System (Outfit, Farben, Komponenten)
    beitritt-website/          QR-Einladungsformular (statisch, Netlify)
    tests/                     Unit-Tests (Node test runner)
    qa/issues/                 Issue-Dokumentation & Kategorien
    tools/                     Build & Checks (standalone, version-check)
    UPDATES.md                 Volle Versionshistorie (3.x Android → 4.x Web)

## Versionierung

`MAJOR.MINOR.PATCH` – MAJOR = Technologie-Epoche (3 = Android, 4 = Web-App),
MINOR = Funktionspaket, PATCH = Fix. `VERSION.json` ist die Quelle der Wahrheit
und wird in `js/version.js` gespiegelt. Nächster Meilenstein: **5.0.0**
(s. `qa/issues/` – Scope-Dokument folgt).
