# Oberstufe (Q1–Q4): keine Klassen-Stundenpläne – jeder hat einen eigenen Plan

## Hintergrund

Der Klassen-Stundenplan (#184) setzt Slots für alle Personen derselben `cls`.
In der Oberstufe (Q1–Q4) gibt es aber **keinen gemeinsamen Kurs-Unterricht** –
jeder Schüler hat einen individuellen Stundenplan. Ein Klassen-Sync wäre dort
falsch: Er würde fremde Pläne überschreiben.

## Ziel

1. **Klassen-Editor beschränken**: Im Klassen-Auswahl-Dialog nur Klassen der
   Unter-/Mittelstufe anbieten (Stufe 5–10 bzw. `cls` ohne `q`-Präfix).
   Q1–Q4 werden ausgeblendet mit Hinweis: „In der Oberstufe hat jeder einen
   eigenen Stundenplan – bitte pro Person im Mitglieds-Dialog pflegen."
2. **Profil-Hinweis**: Beim Öffnen einer Q1–Q4-Person im Mitglieds-Dialog den
   Stundenplan-Abschnitt mit einem dezenten Hinweis markieren:
   „Oberstufe: individueller Stundenplan (kein Klassen-Sync möglich)."
3. **Bulk-Hilfe**: Im Klassen-Editor-Modal ein Info-Zeile, wie viele Personen
   tatsächlich betroffen wären – bei Q-Klassen daher 0 (Editor gar nicht erst öffnen).

## Umsetzung

- `openClassTimetable()`: Klassenliste filtern (`!/^[q7-9]|^1[0-3]$/.test(cls)` –
  bzw. explizit `q1..q4` ausschließen), Info-Text wenn nichts übrig bleibt
- `timetableEditorHtml()`: Wenn `cls` mit `q` beginnt → gelber Hinweis-Banner
  statt des Klassen-Hinweises

## Akzeptanzkriterien

1. Q1–Q4 tauchen im Klassen-Stundenplan-Editor nicht auf.
2. Im Personen-Editor einer Q-Person ist klar erkennbar: individueller Plan.
3. Kein versehentlicher Klassen-Sync, der Q-Pläne überschreibt.
