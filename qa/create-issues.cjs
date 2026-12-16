// Legt die Feature-Issues an (idempotent per Titel-Abgleich). Aufruf: node qa/create-issues.cjs
const { execSync } = require("child_process");
const REPO = "Fabian-dotcom/SaniAlarm-Schicht-Planer";

const groups = [
  {
    tag: "Planung",
    items: [
      [
        "Automatische Ausgleichsplanung: Personen mit zu wenig/viel Dienst priorisieren",
        "Der Solver soll Personen mit Unterbelastung aktiv bevorzugen und Ueberbelastung mit hoher Strafe meiden. Sichtbarer Ausgleichsbericht nach dem Generieren.",
      ],
      [
        "Planungsvorschau: Verteilung vor der Generierung prognostizieren",
        'Vor dem Klick auf "Plan generieren" zeigen, wie sich die Dienstzahlen je Person voraussichtlich entwickeln (Deltas, Fairness-Score).',
      ],
      [
        "Planvarianten: mehrere Plaene erzeugen und Fairness vergleichen",
        "N Varianten mit unterschiedlichem Seed/Gewichtung berechnen, Belastungsabweichung je Variante anzeigen, beste Variante uebernehmen.",
      ],
      [
        "Fairnessvergleich zwischen zwei Plaenen",
        "Zwei Plaene nebeneinander: Wer hat mehr Dienste, wie veraendert sich die Fairness, wo entstehen Engpaesse.",
      ],
      [
        "Manuelle Planoptimierung: bessere Alternativen vorschlagen",
        "Nach manuellen Aenderungen Vorschlaege, wie der Plan fairer wird, ohne das Team zu zerstoeren.",
      ],
      [
        "Automatische Konflikterkennung (Ueberschneidungen, fehlende Personen, unzulaessige Kombinationen)",
        "Globaler Prueflauf ueber alle Tage mit Liste der Verstoesse; Badge auf dem Dashboard.",
      ],
      [
        "Qualifikationspruefung: Warnung bei fehlender AUSB-Abdeckung",
        "Bereits teilweise vorhanden (AUSB-Pflicht); soll explizit als Warnung mit Vorschlag erscheinen.",
      ],
      [
        "Mindestbesetzung vs. Wunschbesetzung trennen",
        "Neue Einstellungen minPerShift (hart) und perShift (Ziel). Unterbesetzung markiert den Tag, aber blockiert nicht.",
      ],
      [
        "Maximalbesetzung: verhindern dass Teams unnoetig gross werden",
        "maxShift existiert; soll harte Grenze incl. Springer/Azubis sein und im Dialog erklaert werden.",
      ],
      [
        "Springeroptimierung: Springer moeglichst fair verteilen",
        "Springer-Dienste pro Person/KW balancieren statt nach Zufall/Eignung.",
      ],
      [
        "Vertretungsvorschlaege bei Ausfaellen",
        "Bei Krankmeldung automatisch geeignete Ersatzpersonen nach allen Regeln vorschlagen (nicht nur nach Eignung).",
      ],
      [
        "Kurzfristige Neuplanung: nur betroffene Tage neu berechnen",
        "Reparaturmodus, der nur das heutige/naechste Fenster neu besetzt und den Rest des Monats unveraendert laesst.",
      ],
      [
        "Planung mit Prioritaeten (Fairness vs. wenige Springerwechsel)",
        "Einstellbare Zielgewichtung: Fairness / Besetzungssicherheit / stabile Teams.",
      ],
      [
        "Planungssimulation: Wirkung einer zusaetzlichen Person oder eines Dients",
        "Simulation ohne Speichern: Was aendert sich wenn Person X dazukommt / ein Tag dazukommt.",
      ],
      [
        "Automatische Pausenregeln (Mindestabstand zwischen Diensten)",
        "minDaysBetweenSteps (z.B. 2 Tage) als weiche/harte Regel konfigurierbar.",
      ],
      [
        "Diensttausch-Assistent: passende Tauschpartner nach allen Regeln finden",
        "Tausch zwischen zwei Personen pruefen (AUSB, Woche, Sperre, Fairness) und Vorschlaege anbieten.",
      ],
      [
        "Planungsbegruendung: warum hat eine Person diesen Dienst",
        "Pro Eintrag die Entscheidungsgruende (Fairness, AUSB, Wunschpartner, Wochenregel) anzeigen.",
      ],
      [
        "Planungssicherheit: sichere vs. Notloesungen markieren",
        "Jeden Eintrag als sicher / knapp / Notloesung kennzeichnen.",
      ],
      [
        "Was-waere-wenn-Modus: alternativer Plan ohne bestehenden zu veraendern",
        "Sandbox-Plan parallel halten, vergleichen, uebernehmen oder verwerfen.",
      ],
    ],
  },
  {
    tag: "Personal",
    items: [
      [
        "Personenprofil mit vollem Verlauf (Dienste, Einsaetze, Aenderungen)",
        "Profil-Dialog erweitern: Heatmap existiert, dazu Aenderungs- und Ausbildungsverlauf.",
      ],
      [
        "Persoenliches Dashboard: naechste Dienste meiner Person",
        "Auf dem Dashboard fokussiert anzeigen, was mich betrifft (naechste Dienste, Ersatznoete).",
      ],
      [
        "Qualifikationsuebersicht (AUSB / in Ausbildung / Helfer)",
        "Filter existiert; braucht eine echte Uebersichtsansicht mit Zahlen je Kategorie.",
      ],
      [
        "Qualifikationsablauf: Erinnerung an Ablauf/Erneuerung",
        "ausbildungsDatum nutzen und warnen, wenn eine Qualifikation alt wird.",
      ],
      [
        "Ausbildungsfortschritt pro Person (Abschnitte)",
        "Ausbildungsabschnitte modellieren und Fortschritt anzeigen.",
      ],
      [
        "Personenstatus: aktiv / pausiert / ausgeschieden / neu",
        "Hinten: available bool; soll zu einem Status-Enum werden (abwaertskompatibel).",
      ],
      [
        "Eintrittsdatum und Austrittsdatum (historisch erhalten)",
        "Personen nicht loeschen, sondern mit Austrittsdatum archivieren.",
      ],
      [
        "Personenvergleich (Bereitschaft, Einsaetze, Belastung)",
        "Zwei Personen nebeneinander vergleichen.",
      ],
      [
        "Personenverlauf als Grafik ueber Monate",
        "Belastungskurve pro Monat im Profil.",
      ],
      [
        "Individuelle Planungspraeferenzen (Wochentage bevorzugt/ausgeschlossen)",
        "Neben Wunschpartner auch Wochentags-Praeferenzen pro Person.",
      ],
      [
        "Freiwillige Zusatzdienste kennzeichnen",
        'Springer/Spontanhelfer als "freiwillig" markieren und in der Statistik ausweisen.',
      ],
      [
        "Erreichbarkeitsstatus (nur organisatorische Kontaktinfo)",
        "kontakt-Feld in der Kartei sichtbar pflegen und in Export beruecksichtigen.",
      ],
      [
        "Gruppenwechsel-Historie",
        "Wann ist jemand in welches Team gewechselt.",
      ],
      [
        "Automatische Erkennung inaktiver Personen",
        "Hinweis bei Personen ohne Dienst in den letzten N Wochen.",
      ],
    ],
  },
  {
    tag: "Kalender",
    items: [
      [
        "Kalender: Ferien und Feiertage als Schulkalender",
        "Ferien/Feiertage pflegen und als FREE-Tage behandeln.",
      ],
      [
        "Klassenarbeits- und Klausurenkalender",
        "Termine pro Klasse/Stufe als Block-Kategorie mit Auswirkung auf Planung.",
      ],
      [
        "Schulveranstaltungen, Projekttage, Wandertage",
        "Event-Kalender mit eigenen Platzhaltern.",
      ],
      [
        "Ausfluege, Klassenfahrten, Ausbildungstermine, Teamtreffen",
        "Weitere Terminarten mit Filtern.",
      ],
      ["Besprechungen und Fortbildungen", "Terminart + Teilnehmerliste."],
      [
        "Wartungstermine fuer Ausruestung und Materialkontrollen",
        "Verweis auf Materialverwaltung, Erinnerungen.",
      ],
      ["Fristen fuer Dokumente", "Wiedervorlage mit Deadline und Warnung."],
      [
        "Geburtstage optional und datensparsam",
        "Opt-in, nur Tag/Monat, kein Jahr.",
      ],
      [
        "Persoenliche und Teamtermine",
        "Termine auf eine Person oder ein Team eingrenzen.",
      ],
      [
        "Wiederkehrende Termine und Terminserien",
        "Serien (taeglich/woechentlich/monatlich) mit Enddatum.",
      ],
      [
        "Erinnerungen vor Terminen",
        "Vorlaufzeit einstellen, Hinweis im Banner.",
      ],
      ["Kalenderexport / -import (.ics)", "ICS-Export und Import."],
      [
        "Kalender-Synchronisierung mit externen Kalendern",
        "Abgleich mit externem ICS (read-only).",
      ],
      [
        "Wochen-, Tages- und Jahresuebersicht",
        "Zusaetzliche Ansichten fuer den Kalender.",
      ],
      ["Filter nach Klasse, Team, Person und Terminart", "Termine filterbar."],
      [
        "Gesamte schulische Belastung pro Woche anzeigen",
        "Wochenlast je Schueler (Dienste + Klausuren + Termine).",
      ],
      [
        "Warnung vor besonders unguenstigen Dienstterminen",
        "Termin nahe am Dienst warnen.",
      ],
    ],
  },
  {
    tag: "Statistik",
    items: [
      [
        "Teamstatistik (Groesse, Kombinationen, Besetzungsquote, Aenderungen)",
        "Eigene Team-Auswertung mit Kennzahlen und Verlauf.",
      ],
      [
        "Prognosen: Engpaesse, Belastung, offene Dienste, Qualifikationsluecken",
        "Prognosemodul fuer die naechsten Monate.",
      ],
      [
        "Ist vs. Soll: tatsaechliche vs. geplante Belastung",
        "Vergleich der Log-Einsaetze mit der Planung.",
      ],
      [
        "Fairness ohne Zufallseffekte",
        "Alarme zufaellig gewichtet, Bereitschaft als Boden; Verzerrung herausrechnen.",
      ],
      [
        "Belastungs-Gerechtigkeit nur unter vergleichbaren Personen",
        "Vergleich nur innerhalb gleicher Qualifikation/Verfuegbarkeit.",
      ],
      [
        "Dienstverteilungs-Simulation (faire Verteilung nach 10 weiteren Diensten)",
        "Monte-Carlo-Simulation der Fairness-Entwicklung.",
      ],
      [
        "Ausreissererkennung",
        "Personen mit stark abweichender Belastung markieren.",
      ],
      ["Historischer Schuljahresvergleich", "Schuljahre gegenueberstellen."],
    ],
  },
  {
    tag: "Material",
    items: [
      [
        "Inventar: Kategorien, Lagerorte, Verantwortliche",
        "Material selbst modellieren statt fester Liste.",
      ],
      [
        "Materialzustand, Defekte, fehlende Gegenstaende",
        "Zustand pro Gegenstand dokumentieren.",
      ],
      [
        "Ausgabe/Rueckgabe und ausgeliehene Gegenstaende",
        "Ausleih-Tracking mit Rueckgabe-Erinnerung.",
      ],
      [
        "Ablaufdaten und Pruef-/Wartungstermine",
        "Datum pro Artikel, Warnung bei Ablauf.",
      ],
      [
        "QR-Codes auf Materialboxen oeffnen Inventarliste",
        "QR je Box erzeugen, Deep-Link in die App.",
      ],
      ["Inventurmodus", "Gefuehrter Durchzaehlmodus mit Soll/Ist."],
      [
        "Verbrauchsstatistik, Bestellvorschlaege, Reparaturdokumentation",
        "Aus dem Einsatz-Log Verbrauch auswerten und Vorschlaege generieren.",
      ],
    ],
  },
  {
    tag: "Ausbildung",
    items: [
      [
        "Ausbildungsuebersicht und Fortschritt pro Person",
        "Modul fuer Kursabschnitte und Nachweise.",
      ],
      ["Terminverwaltung fuer Schulungen", "Schulungstermine mit Teilnehmern."],
      [
        "Fortbildungsnachweise",
        "Nachweise hochladen/verlinken und ablaufen lassen.",
      ],
    ],
  },
  {
    tag: "Automatisierung",
    items: [
      [
        "Erinnerungen: bevorstehende Dienste, unprotokollierte Einsaetze, Materialkontrollen",
        "Regelbasiertes Erinnerungsmodul.",
      ],
      [
        "Automatische Erkennung von Planungsluecken und Vorschlaege",
        "Analyse + aktiver Vorschlag.",
      ],
      [
        "Monatsbericht automatisch erzeugen",
        "Daten sammeln und als PDF/Text erzeugen.",
      ],
      [
        "Warnungen bei hoher Belastung und fehlender Qualifikationsabdeckung",
        "Banner + Benachrichtigungszentrale.",
      ],
      [
        "Datenqualitaetspruefung (fehlende Klasse, doppelte Einsaetze, Widersprueche)",
        "Pruefsuite mit Ergebnisliste.",
      ],
      [
        "Automatische Archivierung alter Plaene und regelmaessige Backups",
        "Archiv + Zeitplan.",
      ],
      [
        "Automatische Inhaltspruefung unvollstaendiger Datensaetze",
        "Warnungen beim Laden/Speichern.",
      ],
    ],
  },
  {
    tag: "Dokumente",
    items: [
      [
        "Monats-/Halbjahres-/Jahresbericht und Jahresabschluss-Assistent",
        "Berichtsgenerator mit Vorlagen.",
      ],
      [
        "Personenuebersicht, Teamuebersicht, Materialbericht als PDF",
        "Zusaetzliche PDF-Exporte.",
      ],
      ["CSV-Export und Import aus CSV/Excel", "Tabellen-Importexport."],
      ["Import aus aelteren App-Versionen", "Migrator fuer alte Datenformate."],
      [
        "Druckoptimierte Ansichten und konfigurierbare Berichte",
        "Print-Stylesheet und Berichtsdialog.",
      ],
      ["Anonymisierte Statistikberichte", "Berichtsoption ohne Namen."],
      [
        "Export einzelner Personen und eines ganzen Schuljahres",
        "Selektiver Export.",
      ],
    ],
  },
  {
    tag: "Bedienkomfort",
    items: [
      [
        "Dunkelmodus und System-Design-Erkennung",
        "Theme umschalten (light/dark/auto) und Accent-Farbe.",
      ],
      [
        "Anpassbare Dashboard-Kacheln, Favoriten, Schnellzugriffe",
        "Layout-Reihenfolge und Favoriten.",
      ],
      ["Globale Suche", "Suchfeld ueber Personen, Tage, Termine, Einsaetze."],
      [
        "Zuletzt geoeffnete Bereiche und individuelle Startseite",
        "Persistenter Start-Tab.",
      ],
      [
        "Sortierbare Tabellen, Filter, Mehrfachauswahl, Massenbearbeitung",
        "Kartei-Mehrfachauswahl.",
      ],
      [
        "Rueckgaengig-Funktion ueber mehrere Schritte",
        "Undo-Stack (siehe separates Issue).",
      ],
      [
        "Verstaendliche Fehlermeldungen und Leere-Zustand-Hinweise",
        "Einheitliche Empty-States + Fehlertexte.",
      ],
      [
        "Hilfe im Bereich und interaktive Einfuehrung",
        "Onboarding (siehe separates Issue).",
      ],
      [
        "Barrierefreiheit, groessere Schrift, Ein-Hand-Bedienung",
        "A11y-Audit, Schriftgroesse, Daumen-Zone.",
      ],
      ["Tablet-Layout, Hoch- und Querformat", "Responsive Tablet-Breakpoints."],
      [
        'Widget "Naechster Dienst" und Benachrichtigungsaktionen',
        "PWA-Widget und Actions.",
      ],
    ],
  },
  {
    tag: "Besonders",
    items: [
      [
        "Aenderungs-Timeline (wer, wann, was)",
        "Handlungsprotokoll mit Filter.",
      ],
      [
        "Plan-Simulator (testweise Personen/Dienste veraendern)",
        "Interaktive Sandbox mit sofortiger Wirkung.",
      ],
      [
        "Datenqualitaetspruefung (eigenstaendig)",
        "Ueberschneidung mit Automatisierung; Abgrenzung im Issue.",
      ],
      ["Planvergleich nebeneinander", "Zwei Plaene diffen."],
      [
        "Schuljahreswechsel-Assistent",
        "Klassenstufen uebertragen, archivieren, Einstellungen behalten.",
      ],
      [
        "Wiederherstellungspunkt vor grossen Aktionen",
        "Snapshot-Slot vor Generierung/Bulk-Operationen.",
      ],
      ["Benachrichtigungszentrale", "Alle Hinweise an einem Ort."],
      ["Schuljahresvergleich", "Mehrere Schuljahre nebeneinander."],
    ],
  },
  {
    tag: "Struktur",
    items: [
      [
        "Navigation nach Bereichen gliedern (Dashboard/Planung/Personal/Einsaetze/Statistik/Organisation/System)",
        "Neue IA mit Unterbereichen; Bestehendes abloesen.",
      ],
      [
        "ui.js in Screen-Module aufteilen",
        "Aufteilung ohne Verhaltensaenderung, Build bleibt loadorder-stabil.",
      ],
      [
        "Mobile: kein horizontales Scrollen auf Standardseiten",
        "Layouts duerfen nur bei grossen Tabellen scrollen.",
      ],
      [
        "Mobile Dashboard: kompakter und uebersichtlicher",
        "Dashboard fuer Mobile neu strukturieren.",
      ],
      [
        "qa/*.cjs nach tests/ konsolidieren",
        "Einmal-Skripte in reproduzierbare Tests ueberfuehren.",
      ],
      [
        "Onboarding fuer neue Nutzer + sinnvolle Leerzustaende",
        "Startflow fuer leere Kartei.",
      ],
      ["Undo-Stack ueber mehrere Schritte", "Globales Undo mit Strg+Z."],
    ],
  },
];

function existing() {
  const out = execSync(
    `gh issue list -R ${REPO} --state all --limit 300 --json title`,
    { encoding: "utf8" },
  );
  return new Set(JSON.parse(out).map((i) => i.title));
}

const have = existing();
let created = 0;
for (const g of groups) {
  for (const [title, body] of g.items) {
    if (have.has(title)) {
      console.log("skip", title);
      continue;
    }
    const full = `**Bereich:** ${g.tag}\n\n${body}`;
    try {
      const url = execSync(
        `gh issue create -R ${REPO} --title ${JSON.stringify(title)} --body-file -`,
        { input: full, encoding: "utf8" },
      ).trim();
      console.log("created", url);
      created++;
    } catch (e) {
      console.error("FAILED", title, e.message);
    }
  }
}
console.log("total created:", created);
