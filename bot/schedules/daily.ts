import { defineSchedule } from "@grok/agent-sdk/schedules";
import { runDelta } from "../lib/check.js";
import { listProjects } from "../lib/store.js";

export default defineSchedule({
  cron: "0 6 * * *",
  async run() {
    const projects = await listProjects();
    for (const project of projects) {
      await runDelta(project.id);
    }
  },
});
