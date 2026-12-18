import { randomUUID } from "node:crypto";
import { runAgent } from "./agent-client.js";
import { createIssue, githubConfigured, installationToken, readRepoFiles } from "./github.js";
import { renderLock } from "./lock.js";
import { evidenceFromCode, mergeFacts, normalizeFact, parseTarget, projectId, readWebsite, targetKey } from "./read-target.js";
import { fetchChanges } from "./rismax.js";
import { deleteProject as removeProject, getProject, githubInstall, listProjects, savePages, saveProject, updateProject } from "./store.js";
import type { DeltaRow, Finding, Project, Run, Step } from "./types.js";

// Ablauf: Der Host liest die Quelle und legt den Lauf an. Der Agent urteilt mit RISmax und meldet
// über Werkzeuge (report_finding, ask_user, judge_change, finish_run). Der Host schließt den Lauf ab.

type OnStep = (step: Step) => void;

export async function runScan(target: string, onStep?: OnStep): Promise<Project> {
  const project = await prepareScan(target, onStep);
  return runOnAgent(project.id, "scan", onStep);
}

// Liest Website oder Repo, übernimmt verworfene Fakten und Antworten und legt einen Scan-Lauf an.
export async function prepareScan(target: string, onStep?: OnStep): Promise<Project> {
  const step = (title: string, detail: string, state: Step["state"]) => onStep?.({ title, detail, state });
  const parsed = parseTarget(target);
  const reading = parsed.kind === "repo" ? "Code lesen" : "Seiten lesen";
  step(reading, parsed.label, "active");
  const evidence = parsed.kind === "repo"
    ? await readInstalledRepo(parsed.label)
    : await readWebsite(parsed.source, undefined, (path, count) => step(reading, `${count} gelesen · ${path}`, "active"));
  step(reading, parsed.kind === "repo" ? `${evidence.pages.length} Dateien` : `${evidence.pages.length} Seiten`, "done");
  const label = /\/fixture\/shop\/?$/.test(parsed.source) ? "Beispiel-Shop" : parsed.label;
  const key = targetKey(parsed.kind, parsed.source);
  const all = await listProjects();
  const previous = all.find((item) => targetKey(item.kind, item.source) === key);
  let id = previous?.id ?? projectId(key);
  for (let n = 2; !previous && all.some((item) => item.id === id); n += 1) id = `${projectId(key)}-${n}`;
  const facts = mergeFacts(previous?.facts, evidence.facts);
  await savePages(id, evidence.documents ?? []);
  const project: Project = {
    id,
    source: parsed.source,
    label: previous?.label ?? label,
    kind: parsed.kind,
    branch: evidence.branch,
    installationId: parsed.kind === "repo" ? (await githubInstall())?.installationId : previous?.installationId,
    linkedRepo: previous?.linkedRepo,
    deltaOff: previous?.deltaOff,
    checked: new Date().toISOString(),
    facts,
    norms: [],
    previousNorms: carried(previous),
    answers: previous?.answers ?? [],
    pending: [],
    pages: evidence.pages,
    loadedNorms: [],
    snapshot: {
      provider: evidence.provider,
      controller: evidence.controller,
      button: evidence.buttons[0],
    },
    steps: [],
    lastDelta: previous?.lastDelta ?? [],
    deltaSince: previous?.deltaSince,
    deltaNote: previous?.deltaNote,
    replayNote: previous?.replayNote,
    run: newRun("scan"),
  };
  return saveProject(project);
}

// Bewertet ein Projekt neu, aus den gespeicherten Seiten und den Fakten, ohne neu zu lesen.
export async function runRejudge(id: string, onStep?: OnStep): Promise<Project> {
  await updateProject(id, (project) => {
    project.previousNorms = carried(project);
    project.norms = [];
    project.run = newRun("scan");
  });
  return runOnAgent(id, "scan", onStep);
}

// Prüft nach einer Antwort nur das betroffene Thema neu.
export async function runAnswer(id: string, topic: string, onStep?: OnStep): Promise<Project> {
  await updateProject(id, (project) => {
    project.run = newRun("answer");
  });
  return runOnAgent(id, "answer", onStep, `Thema: ${topic}`);
}

// Holt neue Normen seit dem letzten Lauf. Gibt es keine, bleibt der Agent aus.
export async function runDelta(id: string, onStep?: OnStep): Promise<Project> {
  const project = await loadDelta(id);
  if (project.deltaOff || !project.lastDelta.some((row) => row.verdict === "offen")) return project;
  await updateProject(id, (current) => {
    current.run = newRun("delta");
  });
  return runOnAgent(id, "delta", onStep);
}

// Spielt eine Novelle nach: der Agent prüft die Normen, die sie ändert. Legt keine Issues an.
export async function runReplay(id: string, onStep?: OnStep, gazette = "BGBl. I Nr. 59/2026"): Promise<Project> {
  await updateProject(id, (project) => {
    project.run = newRun("replay");
    project.replayNote = `Nachgespielt: ${gazette}. Replay legt keine neuen Issues oder PRs an.`;
  });
  return runOnAgent(id, "replay", onStep, `Novelle: ${gazette}`);
}

// Neue Normen aus dem RISmax-Änderungslog. Zeilen warten mit „offen“ auf das Urteil des Agenten.
export async function loadDelta(id: string): Promise<Project> {
  const project = await must(id);
  if (project.deltaOff) {
    return updateProject(id, (current) => {
      current.deltaNote = "Delta ist für dieses Projekt aus.";
    });
  }
  const waiting = project.lastDelta.filter((row) => row.verdict === "offen");
  if (waiting.length > 0) return project;
  const since = project.deltaSince ?? project.checked.slice(0, 10);
  const feed = await fetchChanges(since);
  const rows: DeltaRow[] = [];
  for (const row of feed.rows) {
    if (row.kind !== "added" && row.kind !== "changed" && row.kind !== "removed") continue;
    rows.push({
      cite: row.cite,
      id: row.id,
      heading: row.heading ?? "",
      ikra: row.ikra,
      by: row.by ?? "",
      kind: row.kind,
      url: row.url ?? `https://rismax.at/d/${row.id}`,
      prevId: row.prev?.id ?? undefined,
      inForce: row.in_force !== false,
      verdict: "offen",
      note: "wartet auf Bewertung",
    });
  }
  return updateProject(id, (current) => {
    if (rows.length > 0 || !current.lastDelta.length) current.lastDelta = rows;
    current.deltaSince = feed.until;
    current.deltaNote = feed.logFrom
      ? undefined
      : "Noch keine Zeilen. /changes zeigt Inhalte ab dem nächsten RISmax-Update.";
  });
}

// Startet den Agenten für den angelegten Lauf und schließt ihn danach ab, auch wenn der Agent scheitert.
async function runOnAgent(id: string, kind: Run["kind"], onStep?: OnStep, extra = ""): Promise<Project> {
  const project = await must(id);
  const steps: Step[] = [];
  const track = (step: Step) => {
    const index = steps.findIndex((item) => item.title === step.title);
    if (index >= 0) steps[index] = step;
    else steps.push(step);
    onStep?.(step);
  };
  const message = [
    `law.lock-Lauf ${kind}`,
    `projectId: ${project.id}`,
    `Quelle: ${project.kind} ${project.source}`,
    extra,
  ].filter(Boolean).join("\n");
  const result = await runAgent(message, `${kind} · ${project.label}`, track);
  return finishRun(id, {
    sessionId: result.sessionId,
    summary: result.ok ? undefined : `Agent: ${result.error ?? "Lauf fehlgeschlagen"}`,
    steps,
    failed: !result.ok,
  });
}

// Schließt den Lauf. finish_run des Agenten setzt die Zusammenfassung, der Host ergänzt Sitzung und Schritte.
export async function finishRun(id: string, input: { sessionId?: string; summary?: string; steps?: Step[]; failed?: boolean }): Promise<Project> {
  const project = await updateProject(id, (current) => {
    const run = current.run;
    if (!run) return;
    run.sessionId = input.sessionId ?? run.sessionId;
    if (input.summary && (input.failed || !run.summary)) run.summary = input.summary;
    run.finished = run.finished ?? new Date().toISOString();
    if (input.steps?.length) current.steps = input.steps;
    if (run.kind === "scan" && input.failed && current.norms.length === 0) {
      // Ohne ein einziges Urteil bleiben die alten Befunde stehen, statt einen leeren Bericht zu zeigen.
      current.norms = current.previousNorms ?? [];
    }
    if (!input.failed) current.previousNorms = undefined;
    current.loadedNorms = current.norms.map((norm) => norm.cite);
    if (run.kind !== "delta" && run.kind !== "replay") current.checked = new Date().toISOString();
  });
  if (input.failed) throw new Error(project.run?.summary ?? "Lauf fehlgeschlagen");
  return project;
}

export function runMessageFor(project: Project): string {
  return `law.lock-Lauf ${project.run?.kind ?? "scan"}\nprojectId: ${project.id}\nQuelle: ${project.kind} ${project.source}`;
}

export async function saveFeedback(input: {
  projectId: string;
  topic: string;
  choice: string;
  label: string;
  text: string;
}): Promise<Project> {
  return updateProject(input.projectId, (project) => {
    const norm = project.norms.find((item) => item.topic === input.topic);
    project.answers = project.answers.filter((answer) => answer.topic !== input.topic);
    project.answers.unshift({
      topic: input.topic,
      choice: input.choice,
      label: input.label,
      text: input.text,
      validFor: norm?.ikra ? `${norm.cite} @ ${norm.ikra}` : norm?.cite ?? input.topic,
      ikra: norm?.ikra || undefined,
    });
  });
}

export async function removeFeedback(projectId: string, topic: string): Promise<Project> {
  return updateProject(projectId, (project) => {
    project.answers = project.answers.filter((answer) => answer.topic !== topic);
  });
}

export async function setFact(input: {
  projectId: string;
  action: "drop" | "keep" | "add";
  id?: string;
  text?: string;
}): Promise<Project> {
  return updateProject(input.projectId, (project) => {
    project.facts = project.facts.map((fact) => normalizeFact(fact));
    if (input.action === "add") {
      const text = input.text?.trim() ?? "";
      if (!text) throw new Error("Fakt fehlt");
      const id = projectId(text);
      project.facts = project.facts.filter((fact) => fact.id !== id);
      project.facts.push({ id, text, status: "aktiv", origin: "nutzer" });
    } else {
      const fact = project.facts.find((item) => item.id === input.id);
      if (!fact) throw new Error("Fakt nicht gefunden");
      fact.status = input.action === "drop" ? "verworfen" : "aktiv";
    }
  });
}

export async function renameProject(id: string, label: string): Promise<Project> {
  const next = label.trim();
  if (!next) throw new Error("Name fehlt");
  return updateProject(id, (project) => {
    project.label = next;
  });
}

export async function linkRepo(id: string, repo: string): Promise<Project> {
  const next = repo.trim();
  if (next && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(next)) throw new Error("Repo muss owner/name sein");
  const install = next ? await githubInstall() : undefined;
  return updateProject(id, (project) => {
    project.linkedRepo = next || undefined;
    if (install?.installationId) project.installationId = install.installationId;
  });
}

export async function setDelta(id: string, off: boolean): Promise<Project> {
  return updateProject(id, (project) => {
    project.deltaOff = off;
    project.deltaNote = off ? "Delta ist für dieses Projekt aus." : project.deltaNote;
  });
}

export async function remove(id: string): Promise<void> {
  await must(id);
  await removeProject(id);
}

// Ein Issue je Befund „könnte betreffen“. createIssue findet ein offenes Issue mit gleichem Titel wieder.
export async function publishIssues(project: Project): Promise<Project> {
  const repo = project.linkedRepo ?? (project.kind === "repo" ? project.label : undefined);
  if (!repo || !githubConfigured() || !project.installationId) return project;
  const token = await installationToken(project.installationId);
  const opened = new Map<string, number>();
  for (const norm of project.norms) {
    if (norm.verdict !== "koennte_betreffen" || norm.issue) continue;
    opened.set(norm.cite, await createIssue({ token, repo, title: issueTitle(norm), body: issueBody(norm) }));
  }
  if (opened.size === 0) return project;
  return updateProject(project.id, (current) => {
    for (const norm of current.norms) norm.issue = norm.issue ?? opened.get(norm.cite);
  });
}

export function lockText(project: Project): string {
  return renderLock(project);
}

async function readInstalledRepo(label: string) {
  if (!githubConfigured()) throw new Error("GitHub-App fehlt");
  const install = await githubInstall();
  if (!install?.installationId) throw new Error("Repo verbinden, dann die App auf GitHub installieren");
  const token = await installationToken(install.installationId);
  const repo = await readRepoFiles(token, label);
  return evidenceFromCode(label, repo.files, repo.branch);
}

function newRun(kind: Run["kind"]): Run {
  return { id: randomUUID().slice(0, 8), kind, started: new Date().toISOString(), reported: [] };
}

// Befunde, deren Issue- und PR-Nummern der nächste Lauf übernimmt.
function carried(project: Project | undefined): Finding[] {
  if (!project) return [];
  return project.norms.length ? project.norms : project.previousNorms ?? [];
}

function issueTitle(norm: Finding): string {
  return `law.lock: ${norm.cite} – ${norm.heading}`;
}

function issueBody(norm: Finding): string {
  const lines = [
    `Paragraf: ${norm.cite}`,
    `Fassung ab: ${norm.ikra}`,
    `Fundstelle: ${norm.where ?? "–"}`,
    `Quelle: ${norm.url}`,
  ];
  if (norm.normQuote) lines.push(`Normtext: „${norm.normQuote}“`);
  if (norm.pageQuote) lines.push(`Auf der Seite: „${norm.pageQuote}“`);
  lines.push(`Erwartet: ${norm.expected ?? norm.detail ?? ""}`, "", "Könnte betreffen. Kein Rechtsrat.");
  return lines.join("\n");
}

async function must(id: string): Promise<Project> {
  const project = await getProject(id);
  if (!project) throw new Error("Projekt nicht gefunden");
  return project;
}

export async function connectedInstallation(): Promise<{ installationId?: number; account?: string; configured: boolean }> {
  const saved = await githubInstall();
  return {
    installationId: saved?.installationId,
    account: saved?.account,
    configured: githubConfigured(),
  };
}
