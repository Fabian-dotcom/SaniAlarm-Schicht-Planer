# 5.0.0 – Scope des Major-Updates (Entwurf, Stand 2026-12-16)

## Warum 5.0.0 ein „riesiger Patch" werden muss

Laut unserer Versionierung ist MAJOR = Technologie-Epoche. Der Sprung 4.x → 5.x
rechtfertigt sich nur, wenn sich **Grundlegendes** ändert – nicht einzelne Features.
Deshalb: Wir haben bewusst 4.9.x/4.10.0 für inkrementelle Verbesserungen genutzt und
sammeln den Epochen-Sprung für die Punkte unten.

## Was in 5.0.0 gehören sollte

### 1. Vollständige Store-Migration (Abschluss von #181 Phase 1)

- **localStorage als Quelle ablösen**: App läuft ausschließlich auf `js/store.js`
  (IndexedDB), localStorage nur noch als Legacy-Import-Erkennung
- schemaVersion 3 + Migrations-Skripte (einmaliger Auto-Import beim Boot,
  Fortschrittsanzeige, Rollback-Sicherung)
- Atomare Transaktionen über mehrere Kinds (aktuell schreibt `save()` alles sequenziell)
- Repair-Tool in den Einstellungen (Store-Integrität prüfen, Duplikate finden)

### 2. Optionaler Server-Sync (neue Epoche!)

- Eigene lightweight-Sync-Infrastruktur (z. B. kleine Node/PHP-API + SQLite auf
  eigener Infra) ODER CRDT-basierte Konfliktfreiheit für Multi-Device
- Ende-zu-Ende-Verschlüsselung bleibt bestehen (Server sieht nur Cipher-Text)
- Damit entfällt der „Daten per USB/Export transferieren"-Workflow
- **Erst dann** ist MAJOR wirklich gerechtfertigt: neue Architektur-Ebene (Client ↔ Server)

### 3. Multi-User & Rollen

- Rollen: Admin (Planer) / Teamlead / Mitglied – Lesen/Schreiben getrennt
- Koppelt an Server-Sync und an die Entsperr-Stufen aus #181

### 4. Datenschema 3.0 (Breaking Changes bündeln)

- Ein-/Austritte, Status-Historie und Stundenpläne als **erstklassige Entitäten**
  (aktuell teilweise eingebettet)
- IDs als UUIDs statt laufender Nummern (Voraussetzung für Sync)
- `.saniteam` v3 mit automatischem Up- und **Downgrade-Export** (für alte Clients)

### 5. Entfernen aller Deprecated-Pfade

- Legacy-`ui.js`-Reste, alte Export-Formate < v2, LEGACY_DB_KEYS-Import entfernen
- API-Säuberung: `window.SaniPlanerData`, interne Test-Hooks konsolidieren

## Was NICHT in 5.0.0 gehört (kommt vorher als 4.11.x/4.12.x)

- Untis-Import (#182, P3) – Feature, kein Epochen-Sprung
- Restliche UI-Issues (#152, #159–#161, #167–#170)
- Inventar-Ausbau (#127–#133)
- Simulator/Planvergleiche (#163–#165, #72, #82, #85–#87)

## Empfohlene Reihenfolge bis 5.0.0

1. 4.11: Rest UI-Issues + Inventar (#127–#133) – großes Funktionspaket
2. 4.12: Simulator & Vergleiche (#163–#165, #82, #87) – Planungs-Power
3. 4.13: Untis-Import (#182) – erst nach Stundenplan-Stabilität
4. **5.0.0**: Store-Vollmigration + Server-Sync + Schema 3.0 + Multi-User

Faustregel: 5.0.0 = „Die App verwaltet ihre Daten anders und kann mehrere Geräte."
