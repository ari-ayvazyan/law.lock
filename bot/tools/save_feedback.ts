import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { saveFeedback } from "../lib/check.js";

export default defineTool({
  description: "Speichert eine Nutzerantwort am Projekt, bis sich die Fassung ändert.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    topic: z.string(),
    choice: z.string(),
    label: z.string(),
    text: z.string().optional(),
  }),
  async execute(input) {
    const project = await saveFeedback({ ...input, text: input.text ?? "" });
    return { saved: true, projectId: project.id, topic: input.topic };
  },
});
