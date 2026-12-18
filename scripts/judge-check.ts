import assert from "node:assert/strict";
import { judgeCatalog, judgeChange } from "../bot/lib/judge.js";
import { evidenceFromHtml } from "../bot/lib/read-target.js";
import type { NormDoc } from "../bot/lib/types.js";

const shop = evidenceFromHtml("https://weinshop.example.at/", [
  { path: "/kasse", html: `<p>Grüner Veltliner 14 €</p><p>In den Warenkorb</p><button>Weiter</button>` },
  { path: "/kontakt", html: `<form><input type="email"></form>` },
]);

const norms: NormDoc[] = [
  {
    id: "NOR8",
    cite: "§ 8 FAGG",
    heading: "Besondere Erfordernisse",
    ikra: "2026-09-27",
    url: "https://rismax.at/d/NOR8",
    text: "zahlungspflichtig bestellen",
    inForce: true,
  },
  {
    id: "NOR13",
    cite: "§ 13a FAGG",
    heading: "Rücktritt",
    ikra: "2026-10-01",
    url: "https://rismax.at/d/NOR13",
    text: "Vertrag widerrufen",
    inForce: true,
  },
];

const judged = judgeCatalog(shop, norms, []);
const button = judged.findings.find((item) => item.cite === "§ 8 FAGG");
const alcohol = judged.findings.find((item) => item.topic === "alkohol");
assert.equal(button?.verdict, "koennte_betreffen");
assert.equal(button?.prescribesWording, true);
assert.equal(alcohol?.verdict, "nachfrage");
assert.equal(alcohol?.choices?.length, 3);
assert.ok(judged.pending.includes("Art. 13 DSGVO"));

const delta = judgeChange(
  { cite: "§ 99 DemoG", heading: "Schulwesen", kind: "changed" },
  shop,
  [],
);
assert.equal(delta.verdict, "nicht_relevant");

const known = judgeChange(
  { cite: "§ 8 FAGG", heading: "Bestellbutton", kind: "changed" },
  shop,
  judged.findings,
);
assert.equal(known.verdict, "koennte_betreffen");

console.log("judge ok");
