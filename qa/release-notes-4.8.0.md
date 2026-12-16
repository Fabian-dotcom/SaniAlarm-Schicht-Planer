# SaniAlarm v4.8.0 – Personen, Kalender & Berichte

Zwei neue Funktionspakete (Personen-Verwaltung, Schul-Kalender) plus Berichte/Export – **11 gelöste Issues** in diesem Release-Zyklus. Alte Releases bleiben unverändert verfügbar.

## 👥 Personen-Batch (v4.7.0)

- **Status aktiv/pausiert/ausgetreten (#93)**: Pausierte und ausgetretene Personen sind nicht disponibel – Solver, Springer-/Trainee-Pools und Morgen-Notfall ignorieren sie. Badges in Kartei & Profil.
- **Ein-/Austrittsdatum (#94)**: Eintritt automatisch beim Anlegen, Austritt beim Statuswechsel; Anzeige „dabei seit …" im Profil.
- **Inaktiv-Erkennung (#101)**: Hinweis in der Kartei, wenn eine Person über 90 Tage weder Dienst hatte noch geplant ist.
- **Profil-Verlauf (#88)**: Statuswechsel werden protokolliert und im Profil angezeigt.

## 📅 Kalender-Batch (v4.7.1 / v4.7.2)

- **Ferien & Feiertage (#102)**: Zeiträume in der Sperrtage-Karte pflegen – Tage werden automatisch „Schulfrei", der Solver plant 0 Dienste (browser-verifiziert). Im Backup enthalten.
- **Klausurenkalender (#103)**: Klausuren der nächsten 14 Tage im Tages-Detail; Exam-Pressure in der Belastungsbewertung.
- **Veranstaltungsübersicht (#104)**: Alle Sonder-Tage (Event/Kurz/Frei) mit Rücksetzen.

## 📊 Berichte & Export (v4.8.0)

- **CSV-Export (#146)**: Excel-kompatibel (Semikolon, UTF-8 BOM) inkl. Summenblock pro Person.
- **Monatsbericht (#139)**: Kennzahlen (Dienste, Konflikte, Warnungen, Verteilungs-Spreizung), pro-Person-Liste, offene Punkte – ein Klick in die Zwischenablage.
- **Druckansicht (#148)**: A4-optimierte HTML-Ansicht mit Status-Farben.

## ✅ Qualität

- Alle Unit-Tests grün (Solver 21, Manual-Override 3, Emergency-Swap 4)
- Headless-Browser-QA des Standalone-Builds: 0 Konsolenfehler, alle Tabs & Dialoge funktional

**Volle Historie:** [UPDATES.md](https://github.com/Fabian-dotcom/SaniAlarm-Schicht-Planer/blob/desktop-webapp/UPDATES.md)
