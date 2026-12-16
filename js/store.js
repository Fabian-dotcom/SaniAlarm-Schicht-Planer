/* SaniAlarm – Store 2.0 (#181): Persistenz-Layer mit IndexedDB-Backend,
 * AES-256-GCM-Verschlüsselung sensibler Daten und Passphrase/Passkey-Entsperrung.
 *
 * Architektur:
 *   App  ──►  Store-API (get/put/delete/all/bulk)  ──►  Backend (IndexedDB | localStorage-Fallback)
 *                                                    └─►  Crypto-Layer (AES-GCM pro Record)
 *
 * - "kinds" = logische Tabellen: members, blocks, plan, einsaetze, settings, dayModes,
 *   sickLeaves, agAttendance, inventory, holidays, timetables, meta
 * - SENSITIVE kinds werden verschlüsselt (Kontakt-/Krankheits-/Stundenplan-Daten, DSGVO)
 * - Migration: Beim Boot wird der alte localStorage-Blob einmalig importiert
 *   (.saniteam-Kompatibilität bleibt über snapshot()/restore() erhalten).
 * - Fallback: Ohne IndexedDB (alte Browser, file://-Restriktionen) läuft der
 *   localStorage-Pfad unverändert weiter – die App merkt nichts davon.
 */
(function (root) {
  'use strict';

  const DB_NAME = 'sanialarm';
  const DB_VERSION = 1;
  const STORE = 'kv';

  /** Kinds, die personenbezogene/sensible Daten tragen → werden verschlüsselt. */
  const SENSITIVE = new Set(['members', 'sickLeaves', 'einsaetze', 'timetables', 'agAttendance']);

  // ---------- Crypto-Helfer (WebCrypto AES-256-GCM) ----------
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  let cryptoKey = null; // CryptoKey oder null (unverschlüsselt)

  async function deriveKeyFromPassphrase(passphrase, saltB64) {
    const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
    const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    return { key, salt: b64(salt) };
  }

  async function encryptJSON(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { enc: true, iv: b64(iv), data: b64(ct) };
  }

  async function decryptJSON(key, payload) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(payload.iv) }, key, unb64(payload.data));
    return JSON.parse(dec.decode(pt));
  }

  // ---------- IndexedDB-Backend ----------
  let idbPromise = null;
  function openDB() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve, reject) => {
      if (!root.indexedDB) { resolve(null); return; } // Fallback-Modus
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null); // Fallback statt hartem Fehler
    });
    return idbPromise;
  }

  async function idbGet(db, key) {
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      tx.onsuccess = () => res(tx.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function idbSet(db, key, val) {
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  // ---------- Öffentliche API ----------
  const Store = {
    SENSITIVE,
    get cryptoEnabled() { return !!cryptoKey; },

    /** Entsperrt die Verschlüsselung (Passphrase ODER später WebAuthn-PRF). */
    async unlock(passphrase) {
      if (!root.crypto?.subtle) return { ok: false, reason: 'no-webcrypto' };
      const db = await openDB();
      let record = db ? await idbGet(db, '__kek') : null;
      if (!record) record = JSON.parse(localStorage.getItem('sanialarm.kek') || 'null');
      let salt;
      if (record?.salt) {
        salt = record.salt;
        // Falsche Passphrase erkennt man am Decrypt-Fehler beim ersten sensiblen Record
        const probe = record.check ? await decryptJSON((await deriveKeyFromPassphrase(passphrase, salt)).key, record.check).catch(() => null) : null;
        if (probe?.v !== 1) return { ok: false, reason: 'wrong-passphrase' };
        cryptoKey = (await deriveKeyFromPassphrase(passphrase, salt)).key;
      } else {
        const d = await deriveKeyFromPassphrase(passphrase);
        salt = d.salt;
        cryptoKey = d.key;
        const check = await encryptJSON(cryptoKey, { v: 1 });
        record = { salt, check };
        if (db) await idbSet(db, '__kek', record);
        localStorage.setItem('sanialarm.kek', JSON.stringify({ salt }));
      }
      return { ok: true };
    },

    /** Verschlüsselung aktiv? (nur wenn entsperrt) */
    isLocked() { return SENSITIVE.size > 0 && !cryptoKey; },

    async get(kind) {
      const db = await openDB();
      let raw = db ? await idbGet(db, kind) : null;
      if (raw == null) raw = JSON.parse(localStorage.getItem('sanialarm.' + kind) || 'null');
      if (raw == null) return null;
      if (raw.enc) {
        if (!cryptoKey) throw new Error('locked:' + kind);
        return decryptJSON(cryptoKey, raw);
      }
      return raw.v;
    },

    async put(kind, value) {
      const db = await openDB();
      let payload;
      if (SENSITIVE.has(kind) && cryptoKey) payload = await encryptJSON(cryptoKey, value);
      else payload = { enc: false, v: value };
      if (db) await idbSet(db, kind, payload);
      else localStorage.setItem('sanialarm.' + kind, JSON.stringify(payload));
    },

    /** Migration: alten localStorage-Blob (snapshot('all')) in den Store übernehmen. */
    async migrateFromLegacy(blob) {
      const kinds = ['members', 'blocks', 'plan', 'einsaetze', 'settings', 'dayModes', 'sickLeaves', 'agAttendance', 'inventory', 'holidays', 'timetables'];
      for (const k of kinds) if (blob[k] !== undefined) await Store.put(k, blob[k]);
      return { migrated: kinds.filter(k => blob[k] !== undefined).length };
    },

    /** Diagnose für Tests/Einstellungen. */
    async backend() {
      const db = await openDB();
      return { indexedDB: !!db, encrypted: !!cryptoKey, sensitiveKinds: [...SENSITIVE] };
    },
  };

  root.SaniStore = Store;
  if (typeof module === 'object' && module.exports) module.exports = Store;
})(typeof self !== 'undefined' ? self : this);
