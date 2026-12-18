import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { recordChange } from "../lib/findings.js";

export default defineTool({
  description:
    "Bewertet eine Zeile aus delta_rows für dieses Projekt: nicht_relevant (kein Bezug zu den Fakten), nachfrage " +
    "(nur mit einer Angabe des Betreibers entscheidbar) oder koennte_betreffen (berührt etwas, das die Seite tut). " +
    "Bei koennte_betreffen zusätzlich report_finding für die Norm aufrufen.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    id: z.string().describe("id der Zeile aus delta_rows"),
    verdict: z.enum(["koennte_betreffen", "nachfrage", "nicht_relevant"]),
    note: z.string().describe("Ein Satz Begründung mit Bezug auf einen Fakt"),
  }),
  async execute(input) {
    return recordChange(input);
  },
});
