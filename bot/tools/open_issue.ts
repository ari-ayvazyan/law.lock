import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { publishIssues } from "../lib/check.js";
import { getProject } from "../lib/store.js";

export default defineTool({
  description: "Öffnet ein GitHub-Issue für eine entscheidbare Lücke. Verdoppelt gleiche Norm und Fassung nicht.",
  effect: "idempotent",
  inputSchema: z.object({
    projectId: z.string(),
    cite: z.string(),
  }),
  async execute({ projectId, cite }) {
    const project = await getProject(projectId);
    if (!project) return { opened: false, reason: "Projekt fehlt" };
    const norm = project.norms.find((item) => item.cite === cite);
    if (!norm || norm.verdict !== "koennte_betreffen") {
      return { opened: false, reason: "Nur eine Lücke wird ein Issue" };
    }
    const saved = await publishIssues(project);
    const issue = saved.norms.find((item) => item.cite === cite)?.issue;
    return { opened: Boolean(issue), issue: issue ?? null };
  },
});
