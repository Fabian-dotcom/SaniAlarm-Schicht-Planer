## Befund

Trägt man über **Schicht nachtragen** oder **Person für diesen Tag einplanen** eine Person an einem Tag ein, an dem sie eigentlich gesperrt ist (persönliche Sperre / „Generell verhindert" / Krankmeldung), wird sie sofort von evaluate() (js/core.js, Zeile ~671) als Konflikt (hit) markiert und im Kalender **durchgestrichen** dargestellt (.chip-person.hit, css/app.css Zeile 183). Der Eintrag lässt sich nicht behalten – die Person erscheint dauerhaft als abwesend, egal ob sie den Dienst doch wahrnimmt.

Zusätzlich filtert ankDayCandidates() (js/screens/bulk.js, Zeile ~297) gesperrte Personen komplett aus der Kandidatenliste (!blocked.has(x.id)), d. h. ein manueller Nachtrag gegen die Sperre ist über die UI gar nicht erst möglich.

## Ziel

- **Manuelle Einträge dürfen persönliche Sperren übersteuern:** Wer händisch eine Person einträgt (Schicht nachtragen, Person hinzufügen, Team-Nachtrag), will das bewusst – der Eintrag soll bestehen bleiben und nicht als Konflikt durchgestrichen werden.
- Die **Warnung** (Konflikt-Hinweis, REG/KR-Badge, Erklärtext) soll weiterhin erscheinen, nur die harte Durchstreich-Markierung bzw. der Verlust des Eintrags trifft nicht mehr zu.
- Automatisch generierte Einträge gegen eine Sperre bleiben weiterhin Konflikt (das Solver-Verhalten ändert sich nicht).
- Erkennbar machen: Planeinträge erhalten eine Kennzeichnung manualOverride (z. B. über creditShift/mark), die evaluate() respektiert.

## Akzeptanzkriterien

1. Person mit Sperrtag manuell nachgetragen → Eintrag bleibt, keine Durchstreichung, aber sichtbarer Warn-Hinweis.
2. Automatisch geplanter Eintrag an gesperrter Person → unverändert Konflikt mit Durchstreich.
3. Bestehende Tests (	ests/protocol/) bleiben grün.
