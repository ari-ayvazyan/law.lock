import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { recordFinding } from "../lib/findings.js";

export default defineTool({
  description:
    "Meldet das Urteil zu einer Norm. Der Host prüft die Belege und lehnt mit Grund ab, wenn einer nicht hält: " +
    "normId muss in RISmax existieren und zum cite passen, normQuote muss wörtlich im Normtext stehen, " +
    "pageQuote wörtlich auf der Seite where, absentPattern darf auf keiner Seite treffen. " +
    "verdict koennte_betreffen braucht normQuote und pageQuote oder absentPattern. " +
    "ok = geprüft und erfüllt, offen = geprüft, aber ohne genug Angaben auf den Seiten. Gleicher cite ersetzt die vorige Meldung.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    cite: z.string().describe("Zitat ohne Fassung, z. B. „§ 8 Abs. 2 FAGG“"),
    normId: z.string().describe("Dokumentnummer aus rismax_norm, z. B. NOR40279254"),
    verdict: z.enum(["koennte_betreffen", "ok", "offen"]),
    heading: z.string().describe("Kurz, was betroffen ist, z. B. „Bestellbutton“"),
    where: z.string().optional().describe("Pfad der Seite oder Datei wie in project_overview.pages"),
    element: z.string().optional().describe("Element auf der Seite, z. B. Button „Weiter“"),
    pageQuote: z.string().optional().describe("Wörtlich von der Seite, wie read_page ihn zeigt"),
    absentPattern: z.string().optional().describe("Regulärer Ausdruck für etwas, das auf allen Seiten fehlt"),
    normQuote: z.string().optional().describe("Wörtlich aus dem Normtext"),
    expected: z.string().optional().describe("Was die Norm verlangt, in einem Satz"),
    detail: z.string().optional().describe("Warum es betrifft oder erfüllt ist, ein bis zwei Sätze"),
    prescribesWording: z.boolean().optional().describe("true, wenn die Norm Wert oder Wortlaut genau vorgibt"),
    topic: z.string().optional().describe("Thema einer vorigen Nachfrage, die dieser Befund beantwortet"),
  }),
  async execute(input) {
    const result = await recordFinding(input);
    if (!result.accepted) return { accepted: false, reason: result.reason };
    return { accepted: true, cite: result.finding.cite, ikra: result.finding.ikra, where: result.finding.where };
  },
});
