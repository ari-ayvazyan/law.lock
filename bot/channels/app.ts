import { defineChannel, POST } from "@grok/agent-sdk/channels";
import { z } from "zod";
import { loadDelta, prepareScan, runMessageFor, saveFeedback } from "../lib/check.js";
import { updateProject } from "../lib/store.js";

// Dieselben Läufe wie über server.ts, für Aufrufer der Agenten-Schnittstelle. Der Host liest die Quelle,
// dann startet send() den Agenten. Auf Hosting antwortet jede Route sofort mit 202: das Ergebnis steht danach im Projekt.
export default defineChannel({
  routes: [
    POST("/scan", {
      description: "Prüft eine Website oder ein Repo.",
      bodySchema: z.object({ target: z.string() }),
      async handler(_request, { body, send, waitUntil }) {
        const project = await prepareScan(body.target);
        waitUntil(send(runMessageFor(project), { title: `scan · ${project.label}` }));
        return Response.json({ projectId: project.id }, { status: 202 });
      },
    }),
    POST("/feedback", {
      description: "Speichert eine Antwort am Projekt und lässt das Thema neu prüfen.",
      bodySchema: z.object({
        projectId: z.string(),
        topic: z.string(),
        choice: z.string(),
        label: z.string(),
        text: z.string().optional(),
      }),
      async handler(_request, { body, send, waitUntil }) {
        const project = await saveFeedback({ ...body, text: body.text ?? "" });
        const started = await updateProject(project.id, (current) => {
          current.run = { id: Date.now().toString(36), kind: "answer", started: new Date().toISOString(), reported: [] };
        });
        waitUntil(send(`${runMessageFor(started)}\nThema: ${body.topic}`, { title: `answer · ${project.label}` }));
        return Response.json({ projectId: project.id }, { status: 202 });
      },
    }),
    POST("/delta", {
      description: "Prüft neue Normen seit dem letzten Lauf.",
      bodySchema: z.object({ projectId: z.string() }),
      async handler(_request, { body, send, waitUntil }) {
        const project = await loadDelta(body.projectId);
        if (project.deltaOff || !project.lastDelta.some((row) => row.verdict === "offen")) {
          return Response.json({ projectId: project.id, rows: 0 });
        }
        const started = await updateProject(project.id, (current) => {
          current.run = { id: Date.now().toString(36), kind: "delta", started: new Date().toISOString(), reported: [] };
        });
        waitUntil(send(runMessageFor(started), { title: `delta · ${project.label}` }));
        return Response.json({ projectId: project.id }, { status: 202 });
      },
    }),
  ],
});
