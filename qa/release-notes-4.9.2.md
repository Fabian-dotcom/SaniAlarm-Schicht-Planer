# SaniAlarm v4.9.2 – Klassen-Stundenpläne, Wochenansicht & Datenschutz

Acht Issues/Verbesserungen in diesem Zyklus – und der Grundstein für DSGVO-konforme Datenhaltung. Wir bleiben bewusst in Version 4.x.

## 👥 Klassen-Stundenplan (#184)

- Neuer Button „Klassen-Stundenplan" in der Kartei: **Sport-/Frei-Stunden für eine ganze Klasse/Stufe** auf einmal setzen.
- Individuelle Abweichungen, die jemand von Hand im eigenen Stundenplan gesetzt hat, bleiben erhalten (gestrichelte Markierung = aus der Klasse übernommen).

## 📅 Wochenansicht mit Stundenraster (#185)

- Neuer Toggle **„Woche"** im Dashboard: Zeilen = Stunden (mit Uhrzeiten aus den Schulzeit-Einstellungen), Spalten = Mo–Fr.
- Zeigt stundengenau, wer eingesetzt ist (Team-Chips, `*` = AUSB, grau = Springer-Ergänzung).
- Zellen mit Sport-Dominanz werden gedimmt; Schulfrei-Tage sind markiert; Klick auf eine Zelle öffnet das Tages-Detail.
- Monatsansicht bleibt unverändert.

## ⚖️ Regel-Feinschliff (#180)

- **Fr→Mo über das Wochenende ist jetzt OK**: Lag zwischen zwei Diensten Samstag/Sonntag, gilt der Wochenabstand als erfüllt („Montag-Schicht, dann Freitag" ist erlaubt).
- **Doppelbelegung** (Opt-in in den Einstellungen): Wenn die AUSB-Zahl sonst unter dem Ziel läge, wächst die Schicht bis maxShift um weitere ausgebildete Personen – teurer als ein Wochenabstands-Verstoß, billiger als ein AUSB-Verstoß.

## 🔐 Storage 2.0 – Phase 1+2 (#181)

- **DB-Layer**: Neues `js/store.js` mit IndexedDB-Backend (localStorage-Fallback); `save()` spiegelt Plan & Personen in den Store.
- **AES-256-GCM-Verschlüsselung** für sensible Daten (Kontakte, Krankmeldungen, Stundenpläne, AG-Listen) – PBKDF2 mit 310.000 Iterationen, Entsperrung per Passphrase in der neuen Datenschutz-Karte.
- **Belegt per Unit-Test:** Auf dem Speicher steht kein Klartext; falsche Passphrase wird erkannt.
- Phase 3 (Passkey/Fingerabdruck via WebAuthn-PRF) folgt als eigener Release.

## ✅ Qualität

- 27 Unit-Tests grün (Solver 21, Manual-Override 3, Store 3)
- Browser-QA des Standalone-Builds: Stundenraster, Klassen-Sync, Verschlüsselungs-Unlock – 0 Konsolenfehler

**Volle Historie:** [UPDATES.md](https://github.com/Fabian-dotcom/SaniAlarm-Schicht-Planer/blob/desktop-webapp/UPDATES.md)
