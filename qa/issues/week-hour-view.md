# Wochenansicht mit Stundenraster: Was passiert in welcher Stunde?

## Hintergrund

Jetzt, wo stundengenaue Verfügbarkeit (Stundenplan #179/#183) und später
Doppelbelegungen (#180 Stufe 2) möglich sind, reicht die Monatsansicht (1 Kachel
pro Tag) nicht mehr, um zu sehen, **wer wann wo** eingesetzt ist.

## Ziel

Neue **Wochenansicht** (Toggle neben Monatsnavigation: „Monat | Woche"):

1. **Raster**: Zeilen = Stunden (aus `settings.schoolDay`, inkl. Uhrzeiten),
   Spalten = Mo–Fr.
2. **Zellen-Inhalt**: Belegungen, die in dieser Stunde liegen:
   - Standard-Dienst (`shiftHour`) erscheint in seiner Stunde mit Team-Chips
   - Doppelbelegungen (#180 Stufe 2) erscheinen zusätzlich in ihren Slot-Stunden
   - Stundenplan-Abdeckung: Zellen, in denen viele Personen Sport/Frei haben,
     sind gedimmt (Info „nicht alarmierbar")
3. **Klick auf Zelle** → Tages-Detail zu diesem Tag/Slot (Sprung in bestehende Ansicht).
4. **Tagesmodi** respektieren: frei = Spalte/Zeile ausgegraut, event/short mit Badge.
5. Mobil: horizontales Scrollen nur im Raster (Tabelle ok, siehe UPDATES-Regel).
6. Monatsansicht bleibt unverändert.

## Umsetzung

- Toggle-State `weekView` in bulk.js, `renderCal()` verzweigt auf `renderWeekGrid()`
- Slots aus `settings.schoolDay` + `settings.shiftHour`; Doppelbelegungen aus
  Planeinträgen (`entry.slotHours[]` – wird mit #180 Stufe 2 befüllt)
- Eigene CSS-Klasse `.week-grid` (Tabelle, kein Flex-Überlauf)

## Abhängigkeiten

- #180 Stufe 2 (Doppelbelegung) für Slot-Belegungen – Ansicht funktioniert aber
  auch schon jetzt mit Standard-Diensten + Stundenplan-Dimmen.

## Akzeptanzkriterien

1. Toggle Monat/Woche im Dashboard, Zustand bleibt beim Tab-Wechsel erhalten.
2. Stundenraster zeigt Uhrzeiten aus den Schulzeiteinstellungen.
3. Dienste & Doppelbelegungen erscheinen stundengenau; Sport-dominante Zellen gedimmt.
