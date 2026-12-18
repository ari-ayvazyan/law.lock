import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { getPages, getProject } from "../lib/store.js";

export default defineTool({
  description:
    "Zuerst aufrufen. Liefert die gespeicherte Zusammenfassung eines Projekts: Quelle, Fakten (aktive und verworfene), " +
    "gelesene Seiten mit Länge, gespeicherte Antworten, bisherige Befunde und den laufenden Lauf.",
  effect: "read",
  inputSchema: z.object({ projectId: z.string() }),
  async execute({ projectId }) {
    const project = await getProject(projectId);
    if (!project) return { error: "Projekt nicht gefunden" };
    const pages = await getPages(projectId);
    const findings = (list: typeof project.norms) => list.map((norm) => ({
      cite: norm.cite,
      verdict: norm.verdict,
      heading: norm.heading,
      topic: norm.topic,
      ikra: norm.ikra || undefined,
      issue: norm.issue,
    }));
    return {
      id: project.id,
      label: project.label,
      kind: project.kind,
      source: project.source,
      branch: project.branch,
      run: project.run,
      facts: project.facts.filter((fact) => fact.status === "aktiv").map((fact) => ({ id: fact.id, text: fact.text, where: fact.where, origin: fact.origin })),
      rejectedFacts: project.facts.filter((fact) => fact.status === "verworfen").map((fact) => fact.text),
      pages: pages.map((page) => ({ path: page.path, chars: page.text.length })),
      snapshot: project.snapshot,
      answers: project.answers.map((answer) => ({
        topic: answer.topic,
        choice: answer.choice,
        label: answer.label,
        text: answer.text || undefined,
        validFor: answer.validFor,
        expired: answer.expired,
      })),
      findings: findings(project.norms),
      previousFindings: findings(project.previousNorms ?? []),
      waitingDeltaRows: project.lastDelta.filter((row) => row.verdict === "offen").length,
    };
  },
});
