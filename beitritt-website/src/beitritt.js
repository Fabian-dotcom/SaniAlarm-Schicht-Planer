import { packPerson, unpackPerson } from "./compact.js";

export const RESPONSE_PREFIX = "sani-alarm-beitritt-v2:";
// Kompaktformat: kürzeres Präfix + gepackte Felder → deutlich kleinerer QR-Code.
// Beide Formate bleiben parallel entschlüsselbar (Rückwärtskompatibilität).
export const COMPACT_PREFIX = "sani-b2:";

const MAX_PAYLOAD_LENGTH = 2048;

function bytesFromBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/u.test(value)) {
    throw new Error("Ungültiger Beitrittsschlüssel.");
  }
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(base64);
  return Uint8Array.from(bin, (character) => character.charCodeAt(0));
}

function base64UrlFromBytes(bytes) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

/**
 * Leitet unabhängig vom Format des Einladungsschlüssels (Hex, Base64-URL oder
 * beliebiger Text) immer deterministisch einen 32-Byte-AES-Schlüssel ab.
 * So passen App und Website immer zusammen.
 */
async function deriveKey(secret) {
  const material = new TextEncoder().encode(String(secret ?? "").trim());
  if (!material.length) {
    throw new Error("Ungültiger Beitrittsschlüssel.");
  }
  const digest = await crypto.subtle.digest("SHA-256", material);
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export function normalizePerson(formData) {
  const person = {
    typ: "person",
    version: 2,
    vorname: String(formData.vorname ?? "").trim(),
    nachname: String(formData.nachname ?? "").trim(),
    stufe: String(formData.stufe ?? "").trim(),
    klasse: String(formData.klasse ?? "").trim(),
    kontakt: String(formData.kontakt ?? "").trim(),
    // Ausbildungs-Status: 'helfer' | 'ausbildung' | 'ausb'
    ausbildungsStatus: String(formData.ausbildungsStatus ?? "helfer").trim(),
    // Angenommene Ausbilder-Teams (IDs aus dem QR-Link); leer = alle abgelehnt.
    ausbilderTeams: Array.isArray(formData.ausbilderTeams)
      ? formData.ausbilderTeams.map((t) => Number(t)).filter((n) => Number.isFinite(n))
      : [],
    // Erlaubte/akzeptierte Teams (Checkbox-Auswahl) unverändert separat mitführen.
    ausbilderTeamIds: Array.isArray(formData.ausbilderTeamIds)
      ? formData.ausbilderTeamIds.map((t) => Number(t)).filter((n) => Number.isFinite(n))
      : Array.isArray(formData.ausbilderTeams) ? formData.ausbilderTeams.map(Number).filter(Number.isFinite) : [],
    ausbilderTeamsSpecified: formData.ausbilderTeamsSpecified !== false,
    ausbilderTeamLabels: Array.isArray(formData.ausbilderTeamLabels)
      ? formData.ausbilderTeamLabels.map(([id, label]) => [Number(id), String(label).slice(0, 160)]).filter(([id, label]) => Number.isFinite(id) && label)
      : [],
    ausbilderTeamPrefs: Array.isArray(formData.ausbilderTeamPrefs)
      ? formData.ausbilderTeamPrefs.map((entry) => ({ id: Number(entry?.id), name: String(entry?.name ?? '').slice(0, 160) })).filter(({ id, name }) => Number.isInteger(id) && name)
      : [],
  };

  if (!person.vorname) {
    throw new Error("Bitte gib mindestens deinen Vornamen an.");
  }
  if (person.vorname.length > 80 || person.nachname.length > 100 ||
    person.stufe.length > 20 || person.klasse.length > 20 || person.kontakt.length > 200) {
    throw new Error("Mindestens eine Angabe ist zu lang.");
  }

  return person;
}

export async function encodeResponse(person, secret) {
  const key = await deriveKey(secret);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  // Kompaktformat: gepackte Felder statt ausführlichem JSON → kleinerer QR-Code
  const packed = packPerson(person);
  const plainText = new TextEncoder().encode(JSON.stringify(packed));
  const cipherText = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plainText),
  );
  const encoded = `${COMPACT_PREFIX}${base64UrlFromBytes(nonce)}.${base64UrlFromBytes(cipherText)}`;

  if (encoded.length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Die Angaben sind zu umfangreich für einen QR-Code.");
  }

  return encoded;
}

export async function decodeResponse(encoded, secret) {
  if (typeof encoded !== "string" ||
    (!(encoded.startsWith(RESPONSE_PREFIX) || encoded.startsWith(COMPACT_PREFIX)) ||
    encoded.length > MAX_PAYLOAD_LENGTH)) {
    throw new Error("Ungültiger SaniAlarm-Antwortcode.");
  }

  const isCompact = encoded.startsWith(COMPACT_PREFIX);
  const prefix = isCompact ? COMPACT_PREFIX : RESPONSE_PREFIX;
  const parts = encoded.slice(prefix.length).split(".");
  if (parts.length !== 2) {
    throw new Error("Ungültiger SaniAlarm-Antwortcode.");
  }

  try {
    const key = await deriveKey(secret);
    const nonce = bytesFromBase64Url(parts[0]);
    const cipherText = bytesFromBase64Url(parts[1]);
    if (nonce.length !== 12 || cipherText.length < 16) {
      throw new Error("Ungültiger SaniAlarm-Antwortcode.");
    }
    const plainText = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: nonce },
      key,
      cipherText,
    );
    const raw = JSON.parse(new TextDecoder().decode(plainText));
    const person = isCompact ? unpackPerson(raw) : raw;
    if (typeof person?.vorname !== "string" || !person.vorname.trim() ||
      typeof person.nachname !== "string") {
      throw new Error("Der QR-Code enthält kein gültiges Beitrittsformular.");
    }
    person.typ = "person";
    person.version = 2;
    if (!person.ausbildungsStatus) person.ausbildungsStatus = "helfer";
    return person;
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith("Der QR-Code")) {
      throw cause;
    }
    throw new Error("Der Antwortcode ist ungültig oder passt nicht zu dieser Einladung.");
  }
}
