/**
 * UI-Smoke-Tests: startet die Web-App, öffnet sie headless und prüft
 * Konsolen-/Netzwerkfehler sowie einzelne Verhaltenstests aus tests/ui/*.mjs.
 *
 * Nötig: eine Chromium-Installation (Edge reicht) und playwright-core.
 * Weitere Tests hinzufügen: Datei in tests/ui/ ablegen, die
 * `export default { name, run(page) { ... } }` exportiert.
 */
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3456";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

async function loadPlaywright() {
  try {
    return await import("playwright-core");
  } catch {
    try {
      return await import("playwright");
    } catch {
      return null;
    }
  }
}

async function launchBrowser(pw) {
  try {
    return await pw.chromium.launch({ headless: true });
  } catch {
    for (const exe of [
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    ]) {
      if (existsSync(exe)) {
        return pw.chromium.launch({ headless: true, executablePath: exe });
      }
    }
  }
  return null;
}

async function startServer() {
  try {
    const res = await fetch(BASE_URL);
    if (res.ok) return { kill() {} };
  } catch {}
  const child = spawn("node", ["server.js"], { cwd: root, stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE_URL);
      if (res.ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error("Server nicht erreichbar: " + BASE_URL);
}

const pw = await loadPlaywright();
if (!pw) {
  console.error("playwright(-core) nicht verfügbar – UI-Tests übersprungen.");
  process.exit(2);
}

const server = await startServer();
const browser = await launchBrowser(pw);
if (!browser) {
  server.kill();
  console.error("Kein Chromium/Edge/Brave gefunden.");
  process.exit(2);
}

let failed = 0;
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);

  if (errors.length) {
    console.log("✗ Keine Konsolen-/JS-Fehler beim Start");
    errors.slice(0, 5).forEach((e) => console.log("   - " + e));
    failed++;
  } else {
    console.log("✓ Keine Konsolen-/JS-Fehler beim Start");
  }

  const { readdirSync } = await import("node:fs");
  const dir = join(root, "tests", "ui");
  const files = readdirSync(dir).filter(
    (f) => f.endsWith(".mjs") && f !== "run.mjs",
  );
  for (const f of files) {
    const test = (await import("file://" + join(dir, f))).default;
    if (!test?.run) continue;
    try {
      const problems = await test.run(page);
      if (Array.isArray(problems) && problems.length) {
        console.log(`✗ ${test.name}`);
        problems.forEach((p) => console.log("   - " + p));
        failed++;
      } else if (problems === false) {
        console.log(`✗ ${test.name}`);
        failed++;
      } else {
        console.log(`✓ ${test.name}`);
      }
    } catch (e) {
      console.log(`✗ ${test.name}: ${e.message}`);
      failed++;
    }
  }
  await page.close();
} finally {
  await browser.close();
  server.kill();
}

process.exit(failed ? 1 : 0);
