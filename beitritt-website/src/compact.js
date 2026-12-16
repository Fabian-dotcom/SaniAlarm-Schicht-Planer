/* Kompaktes Draft-Format für den Antwort-QR-Code.
   Statt eines ausführlichen JSON-Objekts werden nur die tatsächlich
   ausgefüllten Felder in einer minimalen, base64url-kodierten Struktur
   übertragen. Das hält den QR-Code klein und scannbar. */

const FELD = {
  v: "vorname",
  n: "nachname",
  s: "stufe",
  k: "klasse",
  c: "kontakt",
  a: "ausbildungsStatus",
};

const STATUS_KURZ = { helfer: "h", ausbildung: "a", ausb: "x" };
const KURZ_STATUS = Object.fromEntries(Object.entries(STATUS_KURZ).map(([k, v]) => [v, k]));

/** Person → kompaktes Objekt (nicht-leere Felder, Teams als ID-Liste). */
export function packPerson(person) {
  const out = {};
  for (const [kurz, lang] of Object.entries(FELD)) {
    const val = String(person[lang] ?? "").trim();
    if (val) {
      out[kurz] = val;
    }
  }
  const status = String(person.ausbildungsStatus ?? "helfer");
  out.a = STATUS_KURZ[status] ?? status.slice(0, 1);
  if (Array.isArray(person.ausbilderTeams) && person.ausbilderTeams.length) {
    out.t = person.ausbilderTeams.map(Number).filter(Number.isFinite);
  }
  if (person.ausbilderTeamsSpecified === false) out.f = 0;
  return out;
}

/** Kompaktes Objekt → Person (Feldnamen zurückübersetzt). */
export function unpackPerson(packed) {
  const person = { typ: "person", version: 2, vorname: "", nachname: "", stufe: "", klasse: "", kontakt: "", ausbildungsStatus: "helfer" };
  for (const [kurz, lang] of Object.entries(FELD)) {
    if (packed[kurz] != null) person[lang] = String(packed[kurz]);
  }
  if (packed.a != null) person.ausbildungsStatus = KURZ_STATUS[packed.a] ?? packed.a;
  person.ausbilderTeams = Array.isArray(packed.t) ? packed.t.map(Number).filter(Number.isFinite) : [];
  person.ausbilderTeamsSpecified = packed.f !== 0;
  return person;
}

/** Beliebiges Objekt → kompakter base64url-String (UTF-8-sicher). */
export function packBase64(value) {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

/** base64url-String → Objekt. */
export function unpackBase64(str) {
  const base64 = String(str).replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(base64);
  const bytes = Uint8Array.from(bin, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
