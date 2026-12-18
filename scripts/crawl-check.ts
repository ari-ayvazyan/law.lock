import assert from "node:assert/strict";
import { readWebsite } from "../bot/lib/read-target.js";

const pages: Record<string, string> = {
  "/": `<!doctype html><title>Shop</title><body>
    <a href="/weine">Weine</a>
    <a href="/impressum">Impressum</a>
    <a href="/datenschutz">Datenschutz</a>
    <button>Menü</button>
  </body>`,
  "/weine": `<!doctype html><title>Weine</title><body>
    <a href="/weine/veltliner">Grüner Veltliner</a>
    <a href="/kasse">Kasse</a>
    <p>In den Warenkorb</p>
  </body>`,
  "/weine/veltliner": `<!doctype html><title>Flasche</title><body>
    <p>Grüner Veltliner, 0,75 l, 14 €. Wein aus der Wachau.</p>
  </body>`,
  "/kasse": `<!doctype html><title>Kasse</title><body><button>Weiter</button></body>`,
  "/impressum": `<!doctype html><title>Impressum</title><body><p>Anbieter: Weinshop Beispiel GmbH.</p></body>`,
  "/datenschutz": `<!doctype html><title>Datenschutz</title><body><p>Verantwortlicher: Andere Stelle GmbH. Cookies.</p></body>`,
  "/kontakt": `<!doctype html><title>Kontakt</title><body><input type="email"></body>`,
};

const get = async (href: string) => {
  const path = new URL(href).pathname;
  const html = pages[path];
  if (!html) throw new Error(`404 ${path}`);
  return html;
};

const first = await readWebsite("https://shop.test/", get);
const second = await readWebsite("https://shop.test/", get);

assert.deepEqual(first.pages, second.pages);
assert.ok(first.pages.includes("shop.test/weine/veltliner"));
assert.ok(first.facts.some((fact) => fact.id === "alkohol"));
assert.equal(first.buttons[0]?.text, "Weiter");
assert.ok(first.facts.some((fact) => fact.id === "datenschutz-email"));
assert.ok(first.facts.some((fact) => fact.id === "anbieter-abweichung"));
assert.equal(first.facts.filter((fact) => fact.text.includes("Menü")).length, 0);

console.log("crawl ok");
