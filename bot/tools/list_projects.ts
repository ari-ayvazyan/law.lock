import { defineTool } from "@grok/agent-sdk/tools";
import { listProjects } from "../lib/store.js";

export default defineTool({
  description: "Listet alle law.lock-Projekte mit projectId, Name, Quelle und ob der tägliche Delta-Lauf aus ist.",
  effect: "read",
  async execute() {
    const projects = await listProjects();
    return {
      projects: projects.map((project) => ({
        projectId: project.id,
        label: project.label,
        source: project.source,
        deltaOff: project.deltaOff ?? false,
      })),
    };
  },
});
