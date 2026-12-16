# Browser-Protokoll-Tests (Playwright)

Diese Skripte prüfen echte UI-Flows im Browser (Massenbelegung, Plan-Persistenz,
Krankmeldung, Team-Dienste, Azubi-Statistik, Fairness, Warnungen, Beitritts-Flow).

Sie sind **keine** Unit-Tests und laufen nicht unter `node --test tests/`, weil sie
einen laufenden Dev-Server auf `http://127.0.0.1:3456` und eine Chromium-/Edge-
Installation benötigen.

## Vorbereitung

1. Dev-Server starten (im Projektordner):
   `npx http-server . -p 3456 -c-1`
2. In einem zweiten Terminal, Tests einzeln starten:
   `node tests/protocol/bulk-fill-test.cjs`

Alternativ alle Skripte nacheinander (Server muss laufen):

```powershell
Get-ChildItem tests/protocol -Include *.cjs,*.js,*.mjs -File | ForEach-Object {
  Write-Host ("== " + $_.Name)
  node $_.FullName
  if ($LASTEXITCODE -ne 0) { Write-Host ("FAILED: " + $_.Name) -ForegroundColor Red }
}
```

## Herkunft

Diese Dateien wurden aus `qa/` hierher konsolidiert (Issue: „qa/\*.cjs als tests/
konsolidieren"). Einmal-Skripte mit festem Inhalt bleiben archiviert unter `qa/`.
