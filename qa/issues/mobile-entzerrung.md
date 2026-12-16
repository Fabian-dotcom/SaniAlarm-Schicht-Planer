# Mobile Entzerrung: Einstellungs-Tab & dichte Bereiche aufsäubern

## Problem

Die Mobile-Ansicht (≤720px) ist an mehreren Stellen überladen – besonders der
**Einstellungs-Tab**: Regeln, Stepper, Erklärkästen (algo), Schulzeiten-Editor,
Saniraum, Datenschutz, Daten/Backup liegen alle untereinander in einer langen,
dichten Liste. Auch das Einsatz-Log und die Kartei sind grenzwertig.

## Ziel: klare Abschnitte statt einer Riesenliste

1. **Einstellungen in Akkordeons/Seccions gruppieren**:
   - „Planungs-Regeln" (Stepper + Switches + algo-Erklärkasten eingeklappt)
   - „Schulstruktur" (Schulzeiten-Editor, eingeklappt)
   - „Mein Profil" (Ich bin, AG-Tag, Saniraum)
   - „Datenschutz & Datenbank" (bestehende Karten)
   - „Daten & Backup" (Export/Import-Grid)
   - `<details>`-Elemente mit offenem Standard auf Desktop, geschlossen auf Mobile
     (`window.matchMedia('(max-width:720px)')`)
2. **Erklärkästen (`.algo`) einklappbar** auf Mobile: summary „So plant der
   Algorithmus …" – Volltext nur bei Interesse
3. **Dashboard-Head-Aktionen**: 6 Buttons in einer Reihe sind zu viel –
   Priorisierung: `Plan generieren` (primary, volle Breite), `Morgen-Notfall`,
   dann eine „Mehr"-Gruppe (Vorschau, Sperrtag, Teilen) als kleines Overflow-Menü
4. **Statistik-Filter-Chips** (tf/mv): horizontal scrollbar statt wrap
   (`overflow-x:auto; flex-wrap:nowrap` – entspricht der bestehenden
   „Tabelle darf scrollen"-Ausnahme)
5. **Log-Tab**: Protokoll-/Inventar-Boxen in `<details>` gruppiert
6. Konsistente Abstände: Karten-Padding mobile 12px (statt 14px), Sektions-Abstand 10px

## Grundsatz (aus der Vergangenheit)

- Mobile First: keine horizontale Scroll-Ausnahme außer Tabellen/Wochenraster
- Touch-Targets ≥44px bleiben
- Desktop-Layout bleibt unverändert

## Umsetzung

- Hauptsächlich `css/app.css` (Media-Query ≤720px) + kleine Template-Änderungen
  in `settings.js` (Gruppierung) und `index.html` (Dashboard-Head)
- Kein JS-Refactoring – nur Darstellung

## Akzeptanzkriterien

1. Einstellungs-Tab mobile: max. 5 sichtbare Abschnitts-Header statt ~20 Zeilen.
2. Alle Funktionen weiterhin erreichbar (kein Funktionsverlust, nur Gruppierung).
3. Dashboard-Head auf 3 primäre Aktionen verdichtet, Rest im Overflow-Menü.
4. Desktop unverändert.
