import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { rismax } from "../lib/rismax.js";
import { trimLong } from "../lib/trim.js";

export default defineTool({
  description:
    "Lädt eine Gesetzesstelle aus RISmax in der heute geltenden Fassung (oder zu einem Datum mit at): " +
    "id (Dokumentnummer für report_finding), cite, ikra (in Kraft seit), text, prev (vorige Fassung). " +
    "law ist das Zitat, z. B. „§ 8 FAGG“, „Art. 13 DSGVO“, „§ 5 ECG“. Eine Novelle wie „BGBl. I Nr. 59/2026“ " +
    "liefert die geänderten Gesetze und Bestimmungen.",
  effect: "read",
  inputSchema: z.object({
    law: z.string(),
    abs: z.string().optional().describe("nur diesen Absatz"),
    at: z.string().optional().describe("Fassung zu diesem Tag, JJJJ-MM-TT"),
  }),
  async execute({ law, abs, at }) {
    return trimLong(await rismax("/norm", { law, abs, at }));
  },
});
