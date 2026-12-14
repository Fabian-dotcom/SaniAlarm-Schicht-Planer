# SaniAlarm v4.6.2 – Planungs-Release 🎉

Dieses Release bündelt **7 gelöste Issues** (#178, #179/#79, #80, #83, #76, #77, #69, #70) und einen wichtigen Stabilitäts-Fix. Alle alten Releases bleiben unverändert verfügbar.

## ✨ Dein Issue: Manuelle Nachträge übersteuern Tagessperren (#178)

- Wer eine Person **händisch** an einem Tag einträgt, an dem sie eigentlich gesperrt ist, will das bewusst: Der Eintrag **bleibt bestehen** und wird **nicht mehr durchgestrichen**.
- Die **Warnung bleibt sichtbar** (MAN-Badge + Hinweistext) – automatische Plan-Einträge gegen eine Sperre bleiben weiterhin harter Konflikt.
- Gesperrte Personen sind in der Kandidatenliste wieder wählbar (mit Warnung, hinten sortiert).
- Morgen-Alarm löst bei manuell übersteuerten Sperren nicht mehr aus.

## 🛠 Planungs-Batch (v4.5.1)

- **Reparaturmodus (#80)**: Neuer Generierungs-Modus – nur offene/konfliktbehaftete Tage werden neu besetzt, alles andere bleibt exakt bestehen.
- **Vertretungsvorschläge nach allen Regeln (#79)**: Ersatz-Rangliste beachtet jetzt Wochen-Regel und Monats-Fairness.
- **Pausenregel (#83)**: Einstellbare Mindestpause zwischen Diensten (0–3 Schultage, weiche Regel mit Warn-Badge).

## ⚖️ Besetzungs-Regeln (v4.6.0)

- **Mindestbesetzung (#76)**: Harte Untergrenze „Min. Personen pro Dienst".
- **Maximalbesetzung (#77)**: maxShift ist jetzt harte Grenze inkl. Springer & Azubis.
- **Ausgleichsplanung (#69)**: Unterbelastete Personen werden bei der Auffüllung bevorzugt.

## 🔭 Planungsvorschau (v4.6.1)

- **#70**: Prognose-Dialog vor der Generierung – offene Tage, Plätze und **Fairness-Score**, Pro-Person-Delta.

## 🐛 Hotfix (v4.6.2)

- `openExport`/`openPanicModal`-Load-Crash beendet: Der Fehler hatte die Initialisierungskette abgebrochen, wodurch der **Einstellungs-Tab leer blieb**. Late-Binding über `window.*` fixes alle drei Konsolenfehler.

## ✅ Qualität

- 28 Unit-Tests grün (Solver 21, Manual-Override 3, Emergency-Swap 4)
- Headless-Browser-QA: 0 Konsolenfehler, alle 5 Tabs füllen sich, alle Modals öffnen
- Standalone-Build geprüft (`dist/SaniAlarm.html`, offline nutzbar)

**Volle Historie:** [UPDATES.md](https://github.com/Fabian-dotcom/SaniAlarm-Schicht-Planer/blob/desktop-webapp/UPDATES.md)
