import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
  // Kein Shell, keine Dateiänderungen: der Agent liest Seiten und Normen nur über die Werkzeuge in bot/tools.
  // read/ls/glob/grep für die Skills im Arbeitsordner, task für die Subagenten.
  tools: ["read", "ls", "glob", "grep", "task"],
  concurrency: { maxRunningTurns: 4 },
  hosting: {
    egressDomains: ["rismax.at", "api.github.com", "github.com"],
    secretNames: ["GITHUB_APP_ID", "GITHUB_APP_PRIVATE_KEY", "GITHUB_APP_SLUG"],
  },
});
