import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { getProject } from "../lib/store.js";

export default defineTool({
  description: "Öffnet einen PR nur bei einer klaren Stelle und grünem Testlauf. Mergt nie.",
  effect: "write",
  inputSchema: z.object({
    projectId: z.string(),
    cite: z.string(),
  }),
  dryRunResult: ({ cite }) => ({ opened: false, cite }),
  async execute({ projectId, cite }) {
    const project = await getProject(projectId);
    const norm = project?.norms.find((item) => item.cite === cite);
    if (!norm?.prescribesWording) return { opened: false, reason: "Norm gibt keinen Wortlaut vor" };
    if (!norm.where) return { opened: false, reason: "Keine eindeutige Stelle" };
    if (!project?.tests) return { opened: false, reason: "Kein Testlauf, nur Issue" };
    return { opened: false, reason: "Merge bleibt aus. PR wird nicht automatisch geöffnet, solange der Testlauf nicht grün gemeldet ist." };
  },
});
