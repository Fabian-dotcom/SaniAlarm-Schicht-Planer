# SaniAlarm – Update-Historie

Diese Datei dokumentiert die Entwicklung von SaniAlarm vom ersten Commit bis heute.
Sie wird mit jedem Release fortgeführt: **jeder Eintrag bekommt seine Versionsnummer**
und die zugehörigen Commits. Neue Einträge kommen nach unten (chronologisch).

Versionsschema (siehe `VERSION.json` und `js/version.js`):

```
MAJOR.MINOR.PATCH
MAJOR  = Technologie-Epoche     3 = Android-App (Kotlin), 4 = Web-App (PWA)
MINOR  = abgeschlossenes Funktionspaket / Issue
PATCH  = Fehlerbehebung oder kleine Anpassung
```

Die Zeitspanne 2026-11-11 → 2026-12-09 enthält zwei Epochen:
die native Android-App (3.x) und die Web-App (4.x).

---

## Epoche 1 – Android-App (Kotlin / Jetpack Compose)

### v3.0.0 · 2026-11-09 – Erste native App

- Monatlicher Dienstplan (4 Wochen × 5 Wochentage), Teams aus 2–3 Personen + Springer.
- Backtracking-Solver, Krankmeldungen (optional tagesgenau), Vertretungsvorschläge,
  Schichttausch mit Regelprüfung, feste Vorbelegungen.
- Personen-Kartei (Klasse, Ausbildung, Partnerwunsch), Team-Ableitung,
  Offline-Beitritt per QR-Code (AES-256-GCM, ohne Server).
- Ausbildungs-Regel (mind. 1 ausgebildete Person pro Team), Statistik mit
  Belastungsindex, Teilen als Text/PDF, `.saniteam`-Export/Import.
- Commits: frühste Planungs-Features (Plan-Generator, Vorbelegungen, Regeln).

### v3.1.0 · 2026-11-09 – Komfort & Planungsqualität

- Statistik-Vorschau (Top 3 nach Belastungsindex), Monatsnavigation im Plan-Tab.
- PersonKachel mit AUSB-Badge und Team-Zugehörigkeit.
- Vorbelegungen werden vor der Planung validiert (konkrete Konfliktmeldungen).
- Tägliche automatische Backups der `.saniteam` (max. 10, Wiederherstellen).
- Plan-Archiv: alter Plan wird automatisch als Historie gesichert.
- Zentraler Kalender-Tab mit Schulterminen und Engpass-Heatmap.
- Ausbildungsdauer präzise im Belastungsindex (Staffelung 1.0–1.3).
- Lokale Benachrichtigung 24 h vor dem eigenen Dienst.
- Schicht-Tauschbörse, wiederkehrende Vorbelegungen, mehrere Gruppen,
  direkte PDF-Datei im Share-Sheet.
- Commits: `bccdb1a`, `f080a72`, `2786d4d`, `28ff2b9`, `da59247`, `5e5ad59`,
  `d1c660e`, `d1a6b11`, `3bc4fe9`, `9c170c1`, `a2fb477`, `d27f5a2`, `076883d`.

### v3.2.0 · 2026-11-09 – Erklärbare Planung & Design

- Schulische Belastung (Termine der nächsten 2 Monate) in der Statistik.
- „Erklärbare Planung": Begründung für gelockerte Regeln, Verteilungsbilanz.
- Design-System (Outfit-Typo, Farben, Bottom-Navigation, Profil-Startseite).
- Performance-Fix der Plan-Generierung, Klassenarbeiten als harte Regel.
- Teilplanung mit Konfliktgründen, Kennzahlen-Engine (10 Kennzahlen).
- Commits: `be264f3`, `1a800cb`, `c9a8d02`, `cdf70a4`, `65a702c`, `999f97a`.

### v3.3.0 · 2026-11-09 – UI-Richtlinie & Fairness-Garantien

- Statistik-Tab mit Progressive Disclosure, Personen-Karten mit Vertrauens-Badge.
- Aufklappbare Admin-Formulare, Erklärtexte an Info-Icons.
- Fairness-Block-Check über den Plan (statt Suchindex).
- Commits: `469f509`.

### v3.4.0 · 2026-11-11 – Sperrdaten, Einsätze, Ferien

- Team-Sperrdaten (z. B. Kalenderfahrt) mit Editor und Begründung.
- Einsatzereignisse (Datum, Uhrzeit, Ort, Teilnahme) und Einsatzquote.
- Verfügbarkeits-Heatmap als dritter Kalender-Modus.
- Ferien/Feiertage automatisch dienstfrei; Verlaufskurven 4/12/26 Wochen.
- Commits: `b9f785b`, `8af23cb`, `90f3655`.

---

## Epoche 2 – Web-App (HTML/CSS/JS, PWA)

> Ab hier wurde die App als reine Browser-Anwendung weiterentwickelt:
> kein Build nötig, Offline-fähig über Service-Worker, Daten im `localStorage`.

### v4.0.0 · 2026-11-11 – Umstieg auf Web-App

- Desktop-Webapp mit den Tabs Dashboard, Kartei, Einsatz-Log, Statistik,
  Einstellungen; `.saniteam`-Schema bleibt kompatibel.
- Beitritt-Portal modernisiert, Stufe/Klasse-Dropdowns, Sperrtage-Modal.
- Kategorie „Generell verhindert" (wiederkehrende Wochentags-Sperren).
- Team-Schichten nachtragen, Fairness-Engine, GitHub-Heatmap-Profil.
- Commits: `745961d`, `b38e636`, `4e9bcc9`, `32d5962`, `6bd2151`,
  `4b41328`, `6b64889`, `6748f4c`, `ff16ffb`, `5788a36`.

### v4.1.0 · 2026-11-12/13 – Crew-Historie, Mentoring, Plan-Schutz

- Einsatz-Crew-Historie, Rollen-Mentoring, Plan-Schutz, AG-Tag, Rangliste.
- Statistik für alle, editierbare Schulzeiten, Trainee-Duo-Präferenz.
- Trainees werden persistiert, generierte Pläne geschützt.
- Warnungen in der Vorschau werden erklärt; wählbare Tage zum Neu-Generieren.
- Commits: `3191799`, `6fda3f5`, `8886a25`, `fe757fe`, `2ed3aef`.

### v4.2.0 · 2026-11-14/16 – Planungs-Solver & Massenbearbeitung

- Tages-Kandidaten respektieren Wochen- und Monats-Fairness.
- Massenbearbeitung: mehrere Kalendertage wählen, leeren, voll belegen.
- Wunschpartner für Azubis (lockere Präferenz), Ausbilder-Team-Präferenz,
  faire Azubi-Rotation nach Statistik.
- Vorschau vor Massenbelegung, Tag-Tausch mit Regelwarnung.
- Statistik-Toggle „Azubis einbeziehen".
- Commits: `a595825`, `b604727`, `52a0b87`, `8973437`, `e3d3cfe`,
  `c9f84ed`, `f6c1608`, `0ee3731`, `8144507`, `a438e84`.

### v4.2.1 · 2026-12-08 – Notfall-Tausch + Trainee-Duo kombiniert

- Merge-Konflikt in `solver.js`/`ui.js`/`core.js` aufgelöst: Notfall-Tausch
  und Krankmodul bleiben zusammen mit den Trainee-Duo-Regeln erhalten.
- Commits: `e835bfd`, `0f0199a`.

### v4.3.0 · 2026-12-09 – Saniraum, Statistik-Umschalter, Mobil-Fixe

- Saniraum-Standort in den Einstellungen bearbeitbar (abwärtskompatibel gespeichert).
- Statistik: Umschalter geplante vs. tatsächlich gelaufene Tage.
- Mobil: Zoom-Sperre beim Tab-Wechsel, Touch-Optimierung.
- Robustheit: 404 beseitigt, Offline-Cache gehärtet, Render-Fehler isoliert.
- Versionierung eingeführt (`VERSION.json`, `js/version.js`, Versionsanzeige).
- Notfall-Wechsellogik zentralisiert und repariert.
- Commits: `a00382e`, `a24ccd8`, `85539c9`, `5ba8499`, `1b3b879`.

### v4.4.0 · 2026-12-09 – Architektur & Bedienung

- `ui.js` (Monolith) in 9 Screen-Module aufgeteilt (`js/screens/*`),
  doppelter `bulkFillDays` entfernt.
- Undo-Stack über mehrere Schritte (20 Schritte, Strg+Z).
- Mobil ohne horizontales Scrollen bei Standardinhalten (Tabellen ausgenommen).
- Kompaktes Dashboard für kleine Bildschirme.
- QA-Skripte (`qa/*.cjs`) nach `tests/protocol/` konsolidiert.
- Commits: `870b4b2`, `7c7d553`, `f534c65`, `5b293a6`, `79a132b`.

### v4.4.1 · 2026-12-09 – Hotfix

- `isSickOn` als Function gehoisted (TDZ-Fehler beim Morgen-Notfall behoben).
- `events.js` wird vor `stats.js`/`settings.js` geladen.
- `node_modules` aus dem Repo entfernt und dauerhaft ignoriert.
- Commits: `8c67ea8`, `3d39f95`, `7952e51`, `28be8d0`.

### v4.4.2 · 2026-12-09 – Dokumentation

- README vollständig überarbeitet (Web-App-Stand, Architektur, Tests).
- Neue Update-Historie `UPDATES.md` (diese Datei, wird ab jetzt fortgeführt).
- Commits: siehe `git log` (Doku-Commit).

---

## Pflege-Regel

1. Jede abgeschlossene Änderung erhöht die Version (Funktion → MINOR, Fix → PATCH).
2. **Beide** Stellen aktualisieren: `VERSION.json` **und** `js/version.js`.
3. Hier einen neuen Eintrag mit Version, Datum, Stichpunkten und Commit-Hashes ergänzen.
4. `CHANGELOG.md` bleibt die kurze „was ist neu"-Liste – `UPDATES.md` ist die volle Geschichte.

### v4.5.0 · 2026-12-11 – Version & Installation in den Einstellungen

- Neue Karte „Version & Installation" im Einstellungen-Tab: angezeigte Version
  kommt aus `VERSION.json` (gespiegelt in `js/version.js`), plus Build-Datum,
  Kanal und Datenformat.
- „Neue Version suchen" prüft das neueste GitHub-Release (Releases-API) und
  bietet den direkten Download der Release-Datei an.
- „Als Web-App installieren" nutzt `beforeinstallprompt` (Chrome/Android),
  mit Anleitung für Safari/Firefox als Fallback.
- PWA-Installation im Release repariert: Chrome verweigerte die Installation,
  weil das Manifest nur ein SVG-Data-URL-Icon enthielt – jetzt echte PNG-Icons
  (`icons/icon-144/192/512.png`, erzeugt mit `tools/make-icons.cjs`),
  Service-Worker-Cache gebumpt (v11).
- Release-Tags `v4.4.3`/`v4.4.4` waren versehentlich auf den Master-Head
  (Android-Stand) gesetzt – beide Tags zeigen jetzt auf den Webapp-Release-Commit.
- Neuer Protokoll-Test `tests/protocol/version-card-test.mjs`.

### v4.5.0a · 2026-12-13 – Manueller Nachtrag übersteuert Tagessperren (#178)

- Neue Sperren-Logik: Wird eine Person **händisch** an einem Tag eingetragen, an dem
  sie eigentlich gesperrt ist (persönliche Sperre, „Generell verhindert", Verfügbarkeit),
  bleibt der Eintrag bestehen und die Person wird **nicht mehr durchgestrichen**.
  Die **Warnung** bleibt sichtbar (MAN-Badge + Hinweistext) (Issue #178).
- Kandidatenliste im Tages-Detail: gesperrte Personen sind wieder wählbar (mit
  Warnhinweis, weiter hinten sortiert) statt hart ausgefiltert.
- Morgen-Alarm: manuell übersteuerte Sperren gelten nicht mehr als Notfall.
- `manualOverride` wird bei `creditShift` gesetzt; automatisch generierte Einträge
  an gesperrter Person bleiben weiterhin harter Konflikt.
- Issue-Hygiene: #60, #61, #68 geschlossen (bereits in v4.3.0/v4.4.1 erledigt).
- Issue-Kategorien dokumentiert (`qa/issues/kategorien.md`).

### v4.5.1 · 2026-12-13 – Planungs-Batch: Reparaturmodus, Vertretungs-Regeln, Pausenregel

- **#80 Reparaturmodus** (neuer Generierungs-Modus): Nur offene/konfliktbehaftete Tage
  im Zeitraum werden neu besetzt, alle anderen Einträge bleiben unangetastet
  (`solve(..., { repairTargets })` in `core.js` sperrt Nicht-Ziel-Tage).
- **#79 Vertretungsvorschläge nach allen Regeln**: Rangliste beachtet jetzt zusätzlich
  die Wochen-Regel (Wer diese Woche schon Dienst hat, rutscht nach hinten mit
  „Fallback”-Hinweis) und die Monats-Fairness.
- **#83 Pausenregel** (neue Einstellung „Mindestpause zwischen Diensten”, 0–3 Schultage,
  weiche Regel mit Warn-Badge `Pausenregel gelockert`).
- VERSION 4.5.1, Tests weiterhin grün (13/13).

### v4.6.0 · 2026-12-13 – Besetzungs-Regeln (#69/#76/#77)

- **#76 Mindestbesetzung**: Neue Einstellung „Min. Personen pro Dienst" (1 bis
  Soll-Besetzung). Darunter wird der Tag mit doppelter Unterbesetzungs-Strafe belegt –
  Unterbesetzung markiert weiterhin, blockiert aber nicht.
- **#77 Maximalbesetzung**: `maxShift` ist jetzt harte Grenze inkl. Springer & Azubis;
  Überschreiten wird mit `PEN.overMax = 500` massiv bestraft (Fallback-Mechanismus).
- **#69 Ausgleichsplanung**: Ergänzungs-Pool wird nach Ist-Belastung sortiert –
  unterbelastete Personen werden bei der Auffüllung bevorzugt.
- VERSION 4.6.0, alle Tests grün (Solver 21/21, Manual-Override & Emergency grün).

### v4.6.1 · 2026-12-13 – Planungsvorschau (#70)

- Neuer „Vorschau"-Button im Dashboard: Prognose-Dialog vor der Generierung zeigt
  offene Tage, zu vergebende Plätze und einen **Fairness-Score** (Spreizung der
  prognostizierten Dienstzahlen).
- Pro-Person-Prognose (bisher ≈ künftig), Hinweis bei unausgeglichener Verteilung,
  Sprung direkt zu „Plan generieren".

### v4.6.2 · 2026-12-14 – Hotfix: Ladereihenfolge & leere Tabs

- `openExport`/`openPanicModal` waren beim Skript-Load der Screen-Module noch nicht
  definiert (später im index.html geladen) → ReferenceErrors brachen die
  Initialisierungskette ab und der Einstellungs-Tab blieb leer.
- Fix: Late-Binding über `window.openExport` / `window.openPanicModal`
  (export.js, settings.js, events.js, stats.js, bulk.js, generate.js).
- Der stats.js-Wrapper für das Notfall-Modal setzt jetzt ebenfalls auf `window` statt
  auf die spätere Funktionsdeklaration.
- Verifiziert im headless Browser: 0 Konsolenfehler, alle 5 Tabs füllen sich,
  Morgen-Notfall & Planungsvorschau öffnen, Einstellungs-Stepper reagieren.
- VERSION 4.6.2.

### v4.7.0 · 2026-12-14 – Personen-Batch: Status, Eintritt, Inaktiv-Erkennung

- **#93 Personen-Status**: Neues Feld „Aktiv / Pausiert / Ausgetreten" im Mitglieds-
  Editor. Pausierte und ausgetretene Personen sind nicht disponibel – der Solver
  (`deployable()`), Springer- und Trainee-Pools sowie das Notfall-Modul ignorieren sie.
  Badges PAUSE/AUSGETRETEN in der Kartei und im Profil.
- **#94 Ein-/Austrittsdatum**: „Eintritt am" wird beim Anlegen automatisch gesetzt
  (nachträglich änderbar); Austritt wird beim Status „Ausgetreten" erfasst und im
  Profil angezeigt („dabei seit …").
- **#101 Inaktiv-Erkennung**: Automatischer Hinweis in der Kartei, wenn eine verfügbare
  Person seit über 90 Tagen weder Dienst hatte noch geplant ist.
- **#88 Profil-Verlauf**: Statuswechsel werden protokolliert (`statusLog`) und im
  Mitglieder-Profil als eigene Verlaufsliste angezeigt.
- VERSION 4.7.0, alle Tests grün (Solver 21, Manual-Override 3).

### v4.7.1 · 2026-12-14 – Ferien & Feiertage (#102)

- Neue Karte „Ferien & Feiertage" in der Sperrtage-Liste: Zeiträume (Von/Bis,
  Einzeltage für Feiertage) mit Bezeichnung anlegen und löschen.
- Tage im Ferien-Zeitraum werden **automatisch als Schulfrei** behandelt
  (`getDayMode` → free): kein regulärer Dienst, Fairness-Zähler neutral.
- Der Solver plant 0 Dienste in Ferien-Zeiträumen (browser-verifiziert).
- Ferien werden im `.saniteam`-Backup mitgeführt (abwärtskompatibel).

### v4.7.2 · 2026-12-14 – Klausurenkalender & Veranstaltungen (#103/#104)

- **#103 Klausurenkalender**: Tages-Detail zeigt Klausuren der nächsten 14 Tage
  (mit Klasse/Stufe und Datum) – Personen mit Klausur sind gesperrt und bekommen
  Exam-Pressure in der Belastungsbewertung.
- **#104 Veranstaltungen/Sonder-Tage**: Übersicht aller Tage mit Sonder-Modus
  (Großevent, Verkürzt, Schulfrei) in der Sperrtage-Karte, inkl. Rücksetzen.
- VERSION 4.7.2.

### v4.8.0 · 2026-12-14 – Berichte & Export (#139/#146/#148)

- **#146 CSV-Export**: Excel-kompatibel (Semikolon, UTF-8 mit BOM) – alle Dienste
  des Monats plus Summenblock pro Person.
- **#139 Monatsbericht**: Automatischer Bericht mit Kennzahlen (Dienste, Konflikte,
  Warnungen, Verteilungs-Spreizung), Dienste pro Person, offene Punkte und
  Warnungen – direkt in die Zwischenablage kopierbar.
- **#148 Druckansicht**: Druckoptimierte HTML-Ansicht (A4, „Jetzt drucken"-Button)
  mit Status-Farben und Footer.
- Alle drei als neue Buttons im „Plan teilen"-Dialog.

### v4.9.0 · 2026-12-16 – Stundenplan-Setter & Regelwerk 2.0 (#179/#183/#180)

**Stundenplan-Setter (#179, inkl. Sport-Slots #183)**
- Neuer Stundenplan-Editor im Mitglieds-Dialog: Raster Wochentag × Stunde (1–7),
  Klick wechselt den Slot-Status **Anwesend → Frei → Sport → Nach Vereinbarung**
  (farbcodiert, Legende inklusive).
- **Sport = nicht alarmierbar (#183)**: Schüler in Sportstunden hören Alarme nicht
  (Spinde/Halle) – der Solver plant sie in diesem Slot nicht, die Notfall-
  Ersatzliste überspringt sie, Tages-Detail zeigt ein `STP`-Warn-Badge.
- Gültigkeit „ab Datum" (Zeiträume für Halbjahre/Klausurphasen), Reset-Button.
- Persistenz im Backup (`.saniteam`, abwärtskompatibel).
- Klassen-Parser akzeptiert jetzt auch „10a"-Format (Buchstaben-Klassen).

**Regelwerk 2.0 (#180 – Stufe 1 & 3)**
- **Stufe 1 – AUSB priorisieren**: Neue Einstellung „AUSB-Ziel pro Dienst"
  (Standard 2). Weniger als Ziel = pro fehlender AUSB-Person 120 Strafpunkte;
  `minAusb` (1) bleibt harter Domänen-Filter. Kosten liegen ÜBER allen
  Wochenabstand-Strafen → der Solver verletzt bei Knappheit zuerst den
  Wochenabstand, nie die AUSB-Absicherung.
- **Stufe 3 – Wochenabstand**: Neue Einstellung „Wochenabstand (Tage)"
  (Standard 6 = Wochenende frei). Verstoß zeigt `Wochenabstand verkürzt`-
  Warnung mit Erklärung im Result-Dialog.
- Neue Solver-Penalties: `rest: 45`, `ausbBelowTarget: 120`, `ausbBelowMin: 900`.
- Beide Regeln im Einstellungs-Tab konfigurierbar (Stepper).

**Verifiziert** (headless Browser): Stundenplan speichern ✓, Sport-Slot blockiert
Verfügbarkeit ✓, Konflikt-Erkennung ✓, Solver mit Stundenplan-Filter ✓ (9 Dienste,
0 offen), Solver-Tests 21/21 grün.

### v4.9.1 · 2026-12-16 – Klassen-Stundenplan, Wochenansicht, Fr→Mo-Regel

- **#184 Klassen-Stundenplan**: Neuer Button „Klassen-Stundenplan" in der Kartei –
  Sport/Frei-Slots für eine **ganze Klasse/Stufe** auf einmal setzen. Individuelle
  Abweichungen (im Personen-Editor von Hand gesetzt) bleiben erhalten; Klassen-Slots
  sind im Raster gestrichelt markiert (`*`).
- **#180 Wochenabstand angepasst**: Liegt zwischen zwei Diensten ein Wochenende
  (z. B. Montag → Freitag), gilt der Abstand als erfüllt – „Mo- then Fr" ist OK.
- **#185 Wochenansicht mit Stundenraster**: Neuer Toggle „Woche" im Dashboard –
  Zeilen = Stunden (mit Uhrzeiten aus den Schulzeiteinstellungen), Spalten = Mo–Fr.
  Zeigt stundengenau, wer eingesetzt ist (Team-Chips, * = AUSB), dimmt Zellen mit
  Sport-Dominanz, respektiert Schulfrei-Tage; Klick öffnet das Tages-Detail.
  Monatsansicht unverändert.
- **#180 Stufe 2 – Doppelbelegung** (Opt-in `preferDoubleBooking`): Wenn die
  AUSB-Zahl sonst unter dem Ziel läge, wächst die Schicht bis maxShift um weitere
  AUSB-Personen (Strafkosten 500 = teurer als Wochenabstand, billiger als AUSB-Verstoß).
- Verifiziert: Wochenraster 7 Zeilen/42 Chips, Klassen-Sync auf 3 Personen, alle Tests grün.

### v4.9.2 · 2026-12-16 – Storage 2.0: DB-Layer & Verschlüsselung (#181 Phase 1+2)

- **Phase 1 – DB-Layer**: Neues Modul `js/store.js` mit Store-API (get/put/backend)
  und IndexedDB-Backend; localStorage bleibt bis zur vollständigen Migration die
  verlässliche Quelle, `save()` spiegelt Plan & Personen zusätzlich in den Store.
  Fallback-Modus für Umgebungen ohne IndexedDB (z. B. `file://`).
- **Phase 2 – Verschlüsselung**: AES-256-GCM über WebCrypto für sensible Kinds
  (members, sickLeaves, einsaetze, timetables, agAttendance). Schlüsselableitung
  PBKDF2 (310.000 Iterationen, SHA-256), Entsperrung per Passphrase in der neuen
  **Datenschutz-Karte** der Einstellungen. Verschlüsselte Records tragen
  `"enc":true` + IV – auf der Platte steht kein Klartext (Unit-Test belegt das).
- **Tests**: 3 neue Store-Tests (Fallback-Round-trip, Cipher-Text-on-Disk,
  falsche-Passphrase-Erkennung) – 3/3 grün.
- **Phase 3 (Passkey/Biometrie über WebAuthn-PRF)** folgt in einem eigenen Release.

### v4.10.0 · 2026-12-16 – Storage 2.0 Phase 3: Passkey/Biometrie (#181) & Projekt-Pflege

- **Passkey-Entsperrung (#181 Phase 3)**: Face ID / Fingerabdruck / Windows Hello /
  Geräte-PIN via WebAuthn-PRF-Extension – aus dem Passkey-Secret wird der
  AES-Schlüssel abgeleitet (passwortlos + verschlüsselt, gerätegebunden).
  `setupPasskey()` / `unlockPasskey()` in `js/store.js`, Buttons in der
  Datenschutz-Karte (Einrichtung/Entsperrung je nach Zustand).
- Fallback-Kette: Passkey → Passphrase; ohne beides bleiben sensible Daten gesperrt.
- **Projekt-Pflege**: Android-Altlasten lokal entfernt (~129 MB: `app/`, `build/`,
  `.gradle/`, `.kotlin/`, `URSPRUNG/` – waren bereits nicht im Git); README vollständig
  auf Web-App-Stand gebracht (Start ohne Build, Handy-Paket, Datenschutz-Abschnitt,
  neue Feature-Liste, Test-/Tooling-Abschnitt).
- Hintergrund für Handy-Builds: `css/`, `js/`, `icons/`, `manifest.json`, `sw.js`,
  `VERSION.json`, `index.html` reichen vollständig; Daten in `.saniteam` + verschlüsselt
  im IndexedDB-Store.

### v4.11.0 · 2026-12-16 – DB-Integration abschließen, Handy-Build, PWA-Update-Fix

- **Daten & Backup auf DB umgestellt (#181)**: Neue Buttons „In DB konvertieren"
  (Snapshot → strukturierte IndexedDB, sensible Bereiche verschlüsselt) und
  „DB prüfen" (Vergleich DB ↔ aktuelle Daten). Status-Pill zeigt den aktiven Modus.
  **Hinweis zur JSON-Ablösung:** Der JSON-Blob im localStorage wird schrittweise
  abgelöst – direkte JSON-Bearbeitung wird künftig nicht mehr unterstützt. Die
  **`.saniteam`-Exporte bleiben** als Backup-/Austauschformat voll erhalten; alte
  JSON-Dateien werden beim Import automatisch in die DB konvertiert.
- **Handy-Build**: `node tools/build-mobile.cjs` erzeugt `dist/mobile/` mit allem,
  was die PWA braucht (css, js, icons, manifest, sw, VERSION.json, index.html,
  server.js, START-HIER.bat, DATEN-HIER.txt für die eigene .saniteam) – Ordner
  aufs Handy kopieren und fertig.
- **PWA-Update-Fix**: Der Service-Worker listete `js/store.js` nicht (fehlte im
  Offline-Cache!) und hatte einen statischen Cache-Namen – deshalb meldete das
  Handy „bereits installiert", obwohl eine neue Version vorlag. Jetzt: Cache-Name
  mit Versionsnummer (`sanialarm-v4.11.0`) + `manifest.json` trägt `version` + `id`.
- Issue #186 angelegt: Android-Benachrichtigungen & App-Shortcuts/Widget.
