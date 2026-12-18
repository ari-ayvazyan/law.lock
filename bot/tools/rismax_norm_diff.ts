import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { rismax } from "../lib/rismax.js";
import { trimLong } from "../lib/trim.js";

export default defineTool({
  description:
    "Vergleicht zwei Fassungen einer Gesetzesstelle wortgenau: was hat sich seit einem Datum geändert. " +
    "Für neue Normen im Delta und für Novellen.",
  effect: "read",
  inputSchema: z.object({
    law: z.string().describe("z. B. „§ 8 FAGG“"),
    from: z.string().describe("Fassung an diesem Tag, JJJJ-MM-TT"),
    to: z.string().optional().describe("Vergleichsfassung, Standard heute"),
  }),
  async execute({ law, from, to }) {
    return trimLong(await rismax("/norm/diff", { law, from, to }), 4000);
  },
});
