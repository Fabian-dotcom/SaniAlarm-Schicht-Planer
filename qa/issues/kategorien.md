# Issue-Kategorien (Stand 2026-12-14, alle OPEN inkl. #178)

## P0 – Neu angelegt, HOHE Priorität (Nutzer-Anforderung 2026-12-14)
- **#179 Stundenplan-Setter pro Person** (manuell; Datenbasis für stundengenaue Verfügbarkeit)
- **#180 Regelwerk 2.0** (AUSB 1–2 pro Team priorisieren, Wochenabstand 6–7 Tage availability-abhängig brechbar, Doppelbelegung statt Tagessperre)
- **#181 Storage 2.0** (DB-Layer statt JSON-Blob, AES-Verschlüsselung, Passkey/Biometrie, DSGVO-Checkliste)
- #182 Untis-Anbindung (**niedrige Priorität**, nur Import später)

## A – Notfall / Krank / Tageslogik (klein, code-nah)

- #60 (Fix) Morgen Notfall Button
- #61 (Implement) Krankheits Fenster bei Ausfall
- #68 Morgen-Notfall: Wechsellogik reparieren (Guards, Krank = Ausfall)
- **#178 Manueller Nachtrag übersteuert persönliche Tagessperre** ← NEU
- #79 Vertretungsvorschläge bei Ausfällen
- #80 Kurzfristige Neuplanung: nur betroffene Tage neu berechnen
- #83 Automatische Pausenregeln (Mindestabstand zwischen Diensten)

## B – Solver & Fairness

- #69 Automatische Ausgleichsplanung
- #70 Planungsvorschau
- #72 Fairnessvergleich zwischen zwei Plänen
- #73 Manuelle Planoptimierung: Alternativen vorschlagen
- #76 Mindestbesetzung vs. Wunschbesetzung
- #77 Maximalbesetzung
- #78 Springeroptimierung
- #81 Planung mit Prioritäten
- #82 Planungssimulation (zusätzl. Person/Dienst)
- #122 Fairness ohne Zufallseffekte
- #123 Belastungs-Gerechtigkeit unter vergleichbaren Personen
- #124 Dienstverteilungs-Simulation

## C – Planungs-Sichtbarkeit & Austausch

- #84 Diensttausch-Assistent
- #85 Planungsbegründung
- #86 Planungssicherheit: sicher vs. Notlösung markieren
- #87 Was-wäre-wenn-Modus
- #163 Plan-Simulator
- #165 Planvergleich nebeneinander

## D – Personen / Statistik / Qualifikation

- #88 Personenprofil mit vollem Verlauf
- #89 Persönliches Dashboard: nächste Dienste
- #90 Qualifikationsübersicht
- #91 Qualifikationsablauf: Erinnerung
- #92 Ausbildungsfortschritt pro Person
- #93 Personenstatus (aktiv/pausiert/…)
- #94 Ein-/Austrittsdatum
- #95 Personenvergleich
- #96 Personenverlauf als Grafik
- #97 Individuelle Planungspräferenzen
- #98 Freiwillige Zusatzdienste kennzeichnen
- #99 Erreichbarkeitsstatus
- #100 Gruppenwechsel-Historie
- #101 Automatische Erkennung inaktiver Personen
- #134 Ausbildungsübersicht und Fortschritt
- #136 Fortbildungsnachweise
- #121 Ist vs. Soll Belastung
- #117 Gesamte schulische Belastung pro Woche
- #118 Warnung vor unguenstigen Dienstterminen
- #119 Teamstatistik
- #120 Prognosen
- #125 Ausreissererkennung
- #126 Historischer Schuljahresvergleich
- #169 Schuljahresvergleich

## E – Kalender & Termine

- #102 Ferien/Feiertage als Schulkalender
- #103 Klassenarbeits-/Klausurenkalender
- #104 Schulveranstaltungen
- #105 Ausflüge, Klassenfahrten, Teamtreffen
- #106 Besprechungen/Fortbildungen
- #107 Wartungstermine
- #108 Fristen für Dokumente
- #109 Geburtstage
- #110 Persönliche/Teamtermine
- #111 Wiederkehrende Termine
- #112 Erinnerungen vor Terminen
- #113 Kalenderexport/-import (.ics)
- #114 Kalender-Synchronisierung
- #115 Wochen-/Tages-/Jahresübersicht
- #116 Filter nach Klasse/Team/Person/Terminart
- #135 Terminverwaltung für Schulungen

## F – Berichte & Export/Import

- #139 Monatsbericht automatisch
- #140 Warnungen bei hoher Belastung
- #141 Datenqualitätsprüfung
- #142 Automatische Archivierung/Backups
- #143 Automatische Inhaltsprüfung
- #144 Monats-/Halbjahres-/Jahresbericht
- #145 PDF-Übersichten
- #146 CSV-Export/Import
- #147 Import aus älteren Versionen
- #148 Druckoptimierte Ansichten
- #149 Anonymisierte Statistikberichte
- #150 Export einzelner Personen/Schuljahre
- #138 Automatische Erkennung Planungslücken

## G – Inventar / Material (großes Fachpaket)

- #127–#133 (7 Issues: Kategorien, Zustand, Ausleihe, Ablaufdaten, QR, Inventur, Verbrauch)

## H – UI / Bedienung / Plattform

- #152 Anpassbare Dashboard-Kacheln
- #159 Barrierefreiheit
- #160 Tablet-Layout
- #161 Widget "Nächster Dienst"
- #167 Wiederherstellungspunkt vor großen Aktionen
- #168 Benachrichtigungszentrale
- #170 Navigation nach Bereichen gliedern

## Reihenfolge-Strategie

1. **Batch 1 (A + kleine B/F-Sofort-Fixe):** #178 + #60/#61/#68 prüfen (vielleicht schon erledigt durch v4.3.0/#MVP – dann schließen), #79/#80/#83.
2. **Batch 2 (B):** Solver-Fairness-Paket.
3. **Batch 3 (D-Kern + H-Schnelle):** Personenstatus, Profil, Verlauf, Dashboard-Kacheln, Wiederherstellungspunkt.
4. **Batch 4 (E-Kern):** Terminpaket auf bestehendem blocks-System.
5. **Batch 5 (F):** Berichte/Export.
6. **Batch 6 (G):** Inventar.
7. **Batch 7 (C + Rest H):** Simulator/Vergleiche/Navigation.

Jeder Batch = eigene MINOR-Version + Commit + UPDATES.md-Eintrag.
Nach jedem 2.–3. Batches → Release-Vorschlag an den Nutzer (Release nicht löschen, nur neue).
