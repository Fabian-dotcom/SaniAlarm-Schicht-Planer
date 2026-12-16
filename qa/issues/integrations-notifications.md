# Integrationen: Android-Benachrichtigung & Widget für anstehende Dienste

## Motivation

Pläne werden oft kurzfristig erstellt oder geändert. Wer die App nicht aktiv
öffnet, merkt zu spät, dass ein neuer Dienst ansteht oder sich etwas geändert hat.
Ziel: **rechtzeitig erinnern**, ohne die App zu öffnen.

## Umsetzungsstufen

### Stufe 1 – Web-Push/Notification (lokal, kein Server nötig)

- **Notification API + Service Worker**: Beim Plan-Speichern/Generieren werden
  zukünftige Dienste geplant (Scheduled Notifications via `showTrigger`/
  Notification Triggers API, wo unterstützt; Fallback: Erinnerung beim nächsten
  App-Start)
- Konfigurierbar: „Erinnere mich X Tage/T Stunden vor meinem Dienst" +
  „Benachrichtigung bei Plan-Änderung, die mich betrifft"
- Berechtigungshinweis im Dashboard (einmalig, dezent)
- Auch sinnvoll: Erinnerung an offene Konflikte („3 Tage next week unbesetzt")

### Stufe 2 – Widget (PWA-Weg)

- PWA hat kein echtes Android-Widget – Optionen:
  a) **Web Share Target + Verknüpfung**: Schnellkachel „Nächster Dienst" als
  Shortcut im App-Menü (manifest `shortcuts`: „Mein nächster Dienst",
  „Morgen-Notfall", „Neuer Einsatz")
  b) **TWA/WebView-Wrapper** (Bubblewrap) → echtes Android-App-Paket mit Widget
  (nächster Dienst + Countdown) – Aufwand mittel, BUT es gibt eine echte APK
- Shortcuts zuerst (manifest.json, 20 Zeilen), TWA später

### Stufe 3 – Native Integrationen (optional, mit Wrapper)

- Calendar-API-Export (`.ics` pro Person – „Nur meine Dienste") – bereits
  teilweise über Export abgedeckt, als Person-spezifischer Abo-Feed ausbauen
- android.intent.SHARE für schnelle Log-Erstellung

## Abhängigkeiten

- Service Worker (`sw.js`) existiert – Erweiterung um Push-/Trigger-Logik
- Stundenplan-Daten (#179) für „wann braucht mich jemand" genau genug
- Server-Sync (#181 Phase 4 / 5.0.0) erst für Remote-Push nötig – lokal reicht Stufe 1

## Priorität

MITTEL – hoher Alltagsnutzen, moderater Aufwand. Stufe 1 + Shortcuts zuerst.

## Akzeptanzkriterien

1. Erinnerung X Stunden vor dem eigenen Dienst (ohne Server, lokal geplant).
2. Plan-Änderungen, die mich betreffen, erzeugen eine Benachrichtigung.
3. App-Shortcuts („Nächster Dienst", „Morgen-Notfall") im Android-Long-Press-Menü.
