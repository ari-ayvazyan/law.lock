import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { rismax } from "../lib/rismax.js";
import { trimLong } from "../lib/trim.js";

export default defineTool({
  description:
    "Sucht in RISmax nach Normen und Entscheidungen, die für eine Tatsache der Seite gelten könnten. " +
    "2–4 Schlüsselbegriffe in der Sprache des Gesetzes (z. B. „Impressum Offenlegung Medieninhaber“). " +
    "Treffer haben id (Dokumentnummer), norm, snippet und url. Danach den Text mit rismax_norm oder rismax_doc lesen.",
  effect: "read",
  inputSchema: z.object({
    q: z.string(),
    coll: z.string().optional().describe("Bundesnormen, Landesnormen, Eu, Vfgh, Vwgh, Justiz, Dsk …, mit Beistrich getrennt"),
    type: z.string().optional().describe("n = Gesetzesstelle, r = Rechtssatz, t = Entscheidungstext"),
    k: z.number().int().min(1).max(25).optional(),
    mode: z.enum(["hybrid", "bm25", "vec"]).optional(),
  }),
  async execute({ q, coll, type, k = 10, mode }) {
    return trimLong(await rismax("/search", { q, coll, type, k, mode }), 1200);
  },
});
