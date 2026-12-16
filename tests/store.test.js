// Store-2.0-Test (#181): IndexedDB-Spiegelung + AES-GCM-Roundtrip (in Node via webcrypto)
const test = require("node:test");
const assert = require("node:assert/strict");

// Minimal-DOM-Stubs für store.js
globalThis.self = globalThis;
globalThis.window = globalThis;
globalThis.btoa = (s) => Buffer.from(s, "binary").toString("base64");
globalThis.atob = (s) => Buffer.from(s, "base64").toString("binary");
// IndexedDB absent → Store fällt auf localStorage-Fallback zurück
const mem = {};
globalThis.localStorage = {
  getItem: (k) => mem[k] ?? null,
  setItem: (k, v) => {
    mem[k] = String(v);
  },
  removeItem: (k) => {
    delete mem[k];
  },
};
globalThis.crypto = require("node:crypto").webcrypto;

const Store = require("../js/store.js");

test("#181: Fallback-Backend funktioniert (put/get round-trip)", async () => {
  const b = await Store.backend();
  assert.equal(b.indexedDB, false, "Node-Test läuft im Fallback");
  await Store.put("members", [{ id: 1, first: "Max" }]);
  const out = await Store.get("members");
  assert.deepEqual(out, [{ id: 1, first: "Max" }]);
});

test("#181: AES-GCM-Verschlüsselung nach Unlock (Round-trip + Cipher-Text on disk)", async () => {
  const res = await Store.unlock("test-passphrase-1234");
  assert.equal(res.ok, true, "Unlock erfolgreich");
  assert.equal(Store.cryptoEnabled, true);
  await Store.put("sickLeaves", [{ id: 1, note: "geistlich vertraulich" }]);
  // Auf der Platte darf kein Klartext stehen
  const raw = mem["sanialarm.sickLeaves"];
  assert.ok(raw.includes('"enc":true'), "Record ist verschlüsselt");
  assert.ok(!raw.includes("geistlich"), "kein Klartext auf der Platte");
  const out = await Store.get("sickLeaves");
  assert.deepEqual(out, [{ id: 1, note: "geistlich vertraulich" }]);
});

test("#181: Falsche Passphrase wird erkannt", async () => {
  const res = await Store.unlock("falsch-passphrase");
  assert.equal(res.ok, false);
  assert.equal(res.reason, "wrong-passphrase");
});
