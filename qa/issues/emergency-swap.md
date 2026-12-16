## Befund auf `desktop-webapp` (v4.0.0)

Die Wechsellogik in `openPanicModal` wurde geprüft. Nach dem ersten Fix in #60 bleiben zwei **echte Fehler** bestehen:

1. **Falsche Reihenfolge der Guards:** Die Prüfung „Ersatz ist selbst abwesend/nicht verfügbar" und „Ersatz ist schon im Team" kommt **erst nachdem** `newTeam[sickIdx] = saniId` geschrieben wurde. Bei einem ungültigen Ersatz ist `entry.team` bereits korrupt, bevor abgebrochen wird.
2. **Krankmeldung zählt nicht als Abwesenheit:** `absentIds`/`findIndex` prüfen nur `available` und `blocks`, nicht `isSickOn()`. Ein als krank gemeldeter Sani wird im Notfall nicht als „ausgefallen" erkannt — die Person wird also nicht ersetzt, sondern nur ergänzt (Unterbesetzung bleibt).

## Ziel

- Guards vor jeder Mutation.
- `absent` = !available ∨ Sperre ∨ krank.
- Wechsel-Logik zentral in `core.js`, damit sie testbar ist (Unit-Tests ohne DOM).
