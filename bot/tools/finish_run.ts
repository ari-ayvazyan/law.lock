import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { getProject, updateProject } from "../lib/store.js";

export default defineTool({
  description:
    "Schließt den Lauf ab, als letzter Schritt. summary: zwei bis drei Sätze, was geprüft wurde und was offen ist. " +
    "checked: jede Norm, die du beurteilt hast. Lehnt ab, solange eine davon keine Meldung hat oder im Delta-Lauf " +
    "eine Zeile noch unbewertet ist.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    summary: z.string(),
    checked: z.array(z.string()).describe("Alle Normen, die du gelesen und beurteilt hast, als cite"),
  }),
  async execute({ projectId, summary, checked }) {
    const project = await getProject(projectId);
    if (!project) return { error: "Projekt nicht gefunden" };
    const waiting = project.run?.kind === "delta" ? project.lastDelta.filter((row) => row.verdict === "offen") : [];
    if (waiting.length > 0) {
      return { finished: false, reason: `Noch unbewertet: ${waiting.map((row) => row.cite).join(", ")}. Bewerte jede Zeile mit judge_change.` };
    }
    const reported = new Set(project.norms.map((norm) => norm.cite));
    const missing = checked.filter((cite) => !reported.has(cite));
    if (missing.length > 0) {
      return {
        finished: false,
        reason: `Für diese Normen fehlt eine Meldung: ${missing.join(", ")}. Melde jede mit report_finding (auch ok oder offen) oder ask_user.`,
      };
    }
    const saved = await updateProject(projectId, (current) => {
      if (!current.run) return;
      current.run.summary = summary.trim();
      current.run.finished = new Date().toISOString();
    });
    const counts = saved.norms.reduce<Record<string, number>>((all, norm) => ({ ...all, [norm.verdict]: (all[norm.verdict] ?? 0) + 1 }), {});
    return { finished: true, counts };
  },
});
