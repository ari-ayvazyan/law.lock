import type { Project } from "./types.js";

const labels: Record<string, string> = {
  koennte_betreffen: "könnte betreffen",
  nachfrage: "nachfrage",
  nicht_relevant: "nicht relevant",
  offen: "offen",
  ok: "ok",
};

export function renderLock(project: Project): string {
  const lines = [
    "# law.lock – erzeugt von law.lock, nicht von Hand ändern",
    `project: ${yaml(project.label)}`,
    `checked: ${project.checked.slice(0, 10)}`,
    "facts:",
  ];
  for (const fact of project.facts) {
    lines.push(`  - ${yaml(fact.text)}`);
  }
  if (project.facts.length === 0) lines.push("  []");
  lines.push("norms:");
  for (const norm of project.norms) {
    lines.push(`  - cite: ${yaml(norm.cite)}`);
    lines.push(`    ikra: ${norm.ikra || "?"}`);
    lines.push(`    url: ${norm.url}`);
    lines.push(`    verdict: ${labels[norm.verdict] ?? norm.verdict}`);
    if (norm.where) lines.push(`    where: ${yaml(norm.where)}`);
    if (norm.issue) lines.push(`    issue: ${norm.issue}`);
    if (norm.pr) lines.push(`    pr: ${norm.pr}`);
  }
  lines.push("answers:");
  for (const answer of project.answers) {
    lines.push(`  - topic: ${yaml(answer.topic)}`);
    lines.push(`    choice: ${yaml(answer.choice)}`);
    if (answer.text) lines.push(`    text: ${yaml(answer.text)}`);
    lines.push(`    valid_for: ${yaml(answer.validFor)}`);
    if (answer.expired) lines.push("    expired: true");
  }
  if (project.answers.length === 0) lines.push("  []");
  lines.push("pending:");
  for (const item of project.pending) lines.push(`  - ${yaml(item)}`);
  if (project.pending.length === 0) lines.push("  []");
  return lines.join("\n") + "\n";
}

function yaml(value: string): string {
  if (/[:#{}[\],&*!|>'"%@`]/.test(value) || value.includes("\n")) {
    return JSON.stringify(value);
  }
  return value;
}
