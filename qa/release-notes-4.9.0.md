# SaniAlarm v4.9.0 – Stundenpläne & Regelwerk 2.0

**Dein Oberstufen-Problem ist gelöst:** Ausfälle am Anfang/Ende des Tages, Freistunden und Sportstunden fließen jetzt in die Planung ein.

## 🗓 Stundenplan-Setter (#179, inkl. Sport #183)

- Pro Person ein Stundenplan-Raster (Wochentag × Stunde 1–7) im Mitglieds-Dialog
- Klick wechselt: **Anwesend → Frei → Sport → Nach Vereinbarung**
- **Sport = nicht alarmierbar**: Schüler in Sportstunden (Spinde/Halle) hören Alarme nicht → der Solver plant sie in diesem Slot nicht, die Notfall-Ersatzliste überspringt sie, Tages-Detail zeigt `STP`-Warn-Badge (manuelle Einträge bleiben möglich)
- Gültigkeit „ab Datum" (Halbjahre/Klausurphasen), Reset-Button
- Im `.saniteam`-Backup enthalten, abwärtskompatibel

## ⚖️ Regelwerk 2.0 (#180 – Stufe 1 & 3)

Neue Prioritäts-Hierarchie, wenn es knapp wird:

1. **AUSB-Absicherung priorisiert**: Konfigurierbares „AUSB-Ziel pro Dienst" (Standard **2**). Weniger als Ziel kostet pro fehlender AUSB-Person 120 Strafpunkte; mindestens 1 AUSB bleibt harter Filter.
2. **Wochenabstand (6–7 Tage)**: Konfigurierbar (Standard 6 = Wochenende frei). Wird bei Knappheit **bevorzugt gebrochen** – nie zulasten der AUSB-Zahl – mit sichtbarer Warnung `Wochenabstand verkürzt` + Erklärung im Result-Dialog.
3. Beide Regeln im Einstellungs-Tab einstellbar (Stepper).

Die restlichen Stufen (stundengenaue Doppelbelegung als eigene Strategie) folgen im selben Issue.

## ✅ Qualität

- Solver-Tests 21/21 grün
- Headless-Browser-QA (Standalone): Stundenplan-Editor 35 Zellen ✓, Sport-Slot blockiert Verfügbarkeit ✓, Einstellungs-Stepper ✓, 0 Konsolenfehler

**Volle Historie:** [UPDATES.md](https://github.com/Fabian-dotcom/SaniAlarm-Schicht-Planer/blob/desktop-webapp/UPDATES.md)
