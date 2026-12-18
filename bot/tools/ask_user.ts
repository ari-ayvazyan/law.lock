import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { recordQuestion } from "../lib/findings.js";

export default defineTool({
  description:
    "Stellt eine Nachfrage, wenn eine Norm nur mit einer Angabe des Betreibers entscheidbar ist (Lizenz, Zweck einer " +
    "Datenerhebung, Zielgruppe). Kein Issue. Gibt es zum topic schon eine gültige Antwort, kommt sie zurück " +
    "(asked: false) und du urteilst mit ihr weiter. Eine Antwort verfällt, wenn sich die Fassung der Norm geändert hat.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    topic: z.string().describe("Kurzer, stabiler Schlüssel, z. B. alkohol-lizenz"),
    heading: z.string().describe("Die Frage, z. B. „Kontaktformular: wofür nutzt ihr die E-Mail?“"),
    detail: z.string().describe("Warum die Antwort zählt, mit Bezug auf die Norm"),
    choices: z.array(z.object({ id: z.string(), label: z.string() })).min(2).max(4),
    cite: z.string().optional(),
    normId: z.string().optional().describe("Dokumentnummer der Norm, an deren Fassung die Antwort hängt"),
  }),
  async execute(input) {
    const result = await recordQuestion(input);
    if (!result.accepted) return { accepted: false, reason: result.reason };
    return result;
  },
});
