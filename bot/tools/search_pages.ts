import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { searchPages } from "../lib/findings.js";
import { getPages } from "../lib/store.js";

export default defineTool({
  description:
    "Durchsucht alle gelesenen Seiten oder Dateien eines Projekts mit einem regulären Ausdruck (ohne Groß/Klein). " +
    "Für Fragen wie „wird irgendwo eine E-Mail erhoben?“ oder „gibt es eine Widerrufsfunktion?“.",
  effect: "read",
  inputSchema: z.object({
    projectId: z.string(),
    pattern: z.string().describe("Regulärer Ausdruck, z. B. widerruf|rücktritt"),
    limit: z.number().int().min(1).max(60).optional(),
  }),
  async execute({ projectId, pattern, limit = 25 }) {
    const pages = await getPages(projectId);
    const result = searchPages(pages, pattern, limit);
    if ("error" in result) return result;
    return { pattern, pagesSearched: pages.length, ...result };
  },
});
