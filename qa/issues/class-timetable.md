# Klassen-Stundenplan: Sport & Freistunden für eine ganze Klasse setzen

## Hintergrund

Der Stundenplan-Setter (#179) gilt pro Person. Bei parallel laufenden Sportstunden
(Kursgruppe = Stufe/Klasse) würde man sonst denselben Sport-Slot für jeden Schüler
einzeln klicken.

## Ziel

1. **Klassen-Raster-Editor** (Kartei → Toolbar-Button „Klassen-Stundenplan"):
   Stufe/Klasse wählen → gleiches Raster wie im Mitglieds-Dialog, aber die
   Änderungen schreiben sich in **alle Personen der Klasse/Stufe**.
2. **Datenmodell**: Kein neues Format – der Editor erzeugt/aktualisiert für jedes
   Klassenmitglied einen Stundenplan-Eintrag (`timetables[]`, gleiche `validFrom`),
   mit Markierung `classSet: true` pro geändertem Slot, damit individuelle
   Person-Abweichungen beim nächsten Klassen-Sync NICHT überschrieben werden:
   - Slot von der Klasse gesetzt → `classSet: true`
   - Slot von Hand an der Person geändert → `classSet` wird entfernt (Individual-Slot)
   - Klassen-Sync ändert nur Slots mit `classSet: true` (oder fehlende)
3. **Übersicht**: Anzeige, wie viele Personen der Klasse den Slot teilen.
4. **Schnell-Aktion**: „Klasse X hat jeden Di 5.–6. Sport" – wahlweise nur
   bestimmte Wochentage/Stunden.

## Akzeptanzkriterien

1. Klassen-Editor setzt Slots für alle Mitglieder der Klasse auf einmal.
2. Individuelle Person-Abweichungen bleiben erhalten (Individual-Slots).
3. Solver/Notfall verhalten sich identisch zu Personen-Stundenplänen.
