import { defineChannel, POST } from "@grok/agent-sdk/channels";
import { z } from "zod";
import { runDelta, runReplay, runScan, saveFeedback } from "../lib/check.js";

export default defineChannel({
  routes: [
    POST("/scan", {
      description: "Prüft eine Website oder ein Repo.",
      bodySchema: z.object({ target: z.string() }),
      async handler(_request, { body }) {
        const project = await runScan(body.target);
        return Response.json(project);
      },
    }),
    POST("/feedback", {
      description: "Speichert eine Antwort am Projekt.",
      bodySchema: z.object({
        projectId: z.string(),
        topic: z.string(),
        choice: z.string(),
        label: z.string(),
        text: z.string().optional(),
      }),
      async handler(_request, { body }) {
        const project = await saveFeedback({ ...body, text: body.text ?? "" });
        return Response.json(project);
      },
    }),
    POST("/delta", {
      description: "Prüft neue Normen seit dem letzten Lauf.",
      bodySchema: z.object({ projectId: z.string() }),
      async handler(_request, { body }) {
        return Response.json(await runDelta(body.projectId));
      },
    }),
    POST("/replay", {
      description: "Spielt BGBl. I Nr. 59/2026 nach, ohne neue Issues.",
      bodySchema: z.object({ projectId: z.string() }),
      async handler(_request, { body }) {
        return Response.json(await runReplay(body.projectId));
      },
    }),
  ],
});
