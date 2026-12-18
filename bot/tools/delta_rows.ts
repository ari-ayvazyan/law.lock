import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { loadDelta } from "../lib/check.js";

export default defineTool({
  description:
    "Neue und geänderte Bundesnormen seit dem letzten Lauf, aus dem RISmax-Änderungslog. Liefert die Zeilen, die noch " +
    "auf ein Urteil warten (verdict offen). Jede Zeile mit judge_change bewerten.",
  effect: "idempotent",
  inputSchema: z.object({ projectId: z.string() }),
  async execute({ projectId }) {
    const project = await loadDelta(projectId);
    const rows = project.lastDelta.filter((row) => row.verdict === "offen");
    return {
      deltaOff: project.deltaOff ?? false,
      since: project.deltaSince,
      note: project.deltaNote,
      rows: rows.map((row) => ({ id: row.id, cite: row.cite, heading: row.heading, kind: row.kind, ikra: row.ikra, by: row.by, prevId: row.prevId, url: row.url })),
    };
  },
});
