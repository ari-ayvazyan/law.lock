import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { rismax } from "../lib/rismax.js";
import { trimLong } from "../lib/trim.js";

export default defineTool({
  description:
    "Liest ein RISmax-Dokument über seine Dokumentnummer (NOR…, JJR_…, RS…, EUR…): Normtext, Entscheidung oder " +
    "Rechtssatz. Lange Texte mit offset aus next_offset weiterlesen.",
  effect: "read",
  inputSchema: z.object({
    id: z.string(),
    offset: z.number().int().min(0).optional(),
  }),
  async execute({ id, offset }) {
    return trimLong(await rismax(`/doc/${encodeURIComponent(id)}`, { section: "text", offset, limit: 15000 }), 16000);
  },
});
