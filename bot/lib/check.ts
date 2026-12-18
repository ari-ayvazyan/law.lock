import { judgeCatalog, judgeChange, expireAnswers } from "./judge.js";
import { createIssue, githubConfigured, installationToken, readRepoFiles } from "./github.js";
import { renderLock } from "./lock.js";
import { evidenceFromCode, mergeFacts, normalizeFact, parseTarget, projectId, readWebsite } from "./read-target.js";
import { STARTER, fetchChanges, fetchGazette, fetchNorm } from "./rismax.js";
import { deleteProject as removeProject, getProject, githubInstall, saveProject } from "./store.js";
import type { CatalogEntry, DeltaRow, Evidence, Finding, NormDoc, Project, Step } from "./types.js";

export async function runScan(target: string): Promise<Project> {
  const parsed = parseTarget(target);
  const evidence = parsed.kind === "repo" ? await readInstalledRepo(parsed.label) : await readWebsite(parsed.source);
  const label = parsed.source.includes("/fixture/shop") ? "Beispiel-Shop" : parsed.label;
  const loaded = await loadStarter();
  const previous = await getProject(projectId(label));
  const facts = mergeFacts(previous?.facts, evidence.facts);
  const answers = expireAnswers(previous?.answers ?? [], loaded.docs.map((doc) => ({ cite: doc.cite, ikra: doc.ikra })));
  const judged = judgeCatalog({ ...evidence, facts }, loaded.docs, answers);
  const project: Project = {
    id: projectId(label),
    source: parsed.source,
    label: previous?.label && previous.label !== parsed.label ? previous.label : label,
    kind: parsed.kind,
    branch: evidence.branch,
    installationId: parsed.kind === "repo" ? (await githubInstall())?.installationId : previous?.installationId,
    linkedRepo: previous?.linkedRepo,
    deltaOff: previous?.deltaOff,
    checked: new Date().toISOString(),
    facts,
    norms: keepIssues(judged.findings, previous?.norms ?? []),
    answers,
    pending: judged.pending,
    pages: evidence.pages,
    loadedNorms: loaded.docs.map((doc) => doc.cite),
    catalog: catalogOf(loaded.docs),
    snapshot: {
      provider: evidence.provider,
      controller: evidence.controller,
      button: evidence.buttons[0],
    },
    steps: stepsFor(evidence.pages, facts.filter((fact) => fact.status === "aktiv").length, loaded.docs, loaded.pending),
    lastDelta: previous?.lastDelta ?? [],
    deltaSince: previous?.deltaSince,
    deltaNote: previous?.deltaNote,
    replayNote: previous?.replayNote,
  };
  return saveProject(project);
}

export async function runDelta(id: string): Promise<Project> {
  const project = await must(id);
  if (project.deltaOff) {
    project.deltaNote = "Delta ist für dieses Projekt aus.";
    return saveProject(project);
  }
  const since = project.deltaSince ?? project.checked.slice(0, 10);
  const feed = await fetchChanges(since);
  const rows: DeltaRow[] = [];
  for (const row of feed.rows) {
    if (row.kind !== "added" && row.kind !== "changed" && row.kind !== "removed") continue;
    const judged = judgeChange(
      { cite: row.cite, heading: row.heading ?? "", kind: row.kind },
      { facts: project.facts, text: project.facts.map((fact) => fact.text).join(" ") },
      project.norms,
    );
    rows.push({
      cite: row.cite,
      id: row.id,
      heading: row.heading ?? "",
      ikra: row.ikra,
      by: row.by ?? "",
      kind: row.kind,
      url: row.url ?? `https://rismax.at/d/${row.id}`,
      prevId: row.prev?.id,
      inForce: row.in_force !== false,
      verdict: judged.verdict,
      note: judged.note,
    });
  }
  project.lastDelta = rows;
  project.deltaSince = feed.until;
  project.deltaNote = feed.logFrom
    ? undefined
    : "Noch keine Zeilen. /changes zeigt Inhalte ab dem nächsten RISmax-Update.";
  return saveProject(project);
}

export async function runReplay(id: string): Promise<Project> {
  const project = await must(id);
  const docs = await fetchGazette("BGBl. I Nr. 59/2026");
  const shown = docs.filter((doc) => doc.cite === "§ 8 FAGG" || doc.cite === "§ 13a FAGG");
  if (!shown.some((doc) => doc.cite === "§ 13a FAGG")) {
    const withdrawal = await fetchNorm("§ 13a FAGG");
    if (withdrawal) shown.push(withdrawal);
  }
  const keep = new Set(["§ 8 FAGG", "§ 13a FAGG", "Art. 13 DSGVO", "Alkohol", "Datenschutzerklärung", "Impressum", "AGB"]);
  project.norms = project.norms.filter((norm) => keep.has(norm.cite));
  project.replayNote = "Replay legt keine neuen Issues oder PRs an. Gleiche Norm und Fassung bleibt offen.";
  for (const doc of shown) {
    const existing = project.norms.find((norm) => norm.cite === doc.cite);
    if (!existing) continue;
    existing.ikra = doc.ikra || existing.ikra;
    existing.url = doc.url;
    if (doc.cite === "§ 13a FAGG" && existing.verdict === "offen") {
      existing.verdict = "koennte_betreffen";
      existing.expected = "Rücktrittsfunktion „Vertrag widerrufen“, Bestätigung „Widerruf bestätigen“";
    }
  }
  return saveProject(project);
}

export async function saveFeedback(input: {
  projectId: string;
  topic: string;
  choice: string;
  label: string;
  text: string;
}): Promise<Project> {
  const project = await must(input.projectId);
  const norm = project.norms.find((item) => item.topic === input.topic);
  project.answers = project.answers.filter((answer) => answer.topic !== input.topic);
  project.answers.unshift({
    topic: input.topic,
    choice: input.choice,
    label: input.label,
    text: input.text,
    validFor: norm?.ikra ? `${norm.cite} @ ${norm.ikra}` : norm?.cite ?? input.topic,
    ikra: norm?.ikra,
  });
  return rejudge(await saveProject(project));
}

export async function setFact(input: {
  projectId: string;
  action: "drop" | "keep" | "add";
  id?: string;
  text?: string;
}): Promise<Project> {
  const project = await must(input.projectId);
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
  return rejudge(project);
}

export async function renameProject(id: string, label: string): Promise<Project> {
  const project = await must(id);
  const next = label.trim();
  if (!next) throw new Error("Name fehlt");
  project.label = next;
  return saveProject(project);
}

export async function linkRepo(id: string, repo: string): Promise<Project> {
  const project = await must(id);
  const next = repo.trim();
  project.linkedRepo = next || undefined;
  if (next) {
    const install = await githubInstall();
    if (install?.installationId) project.installationId = install.installationId;
  }
  return saveProject(project);
}

export async function setDelta(id: string, off: boolean): Promise<Project> {
  const project = await must(id);
  project.deltaOff = off;
  project.deltaNote = off ? "Delta ist für dieses Projekt aus." : project.deltaNote;
  return saveProject(project);
}

export async function remove(id: string): Promise<void> {
  await must(id);
  await removeProject(id);
}

export async function publishIssues(project: Project): Promise<Project> {
  const repo = project.linkedRepo ?? (project.kind === "repo" ? project.label : undefined);
  if (!repo || !githubConfigured() || !project.installationId) return project;
  const token = await installationToken(project.installationId);
  for (const norm of project.norms) {
    if (norm.verdict !== "koennte_betreffen" || norm.issue) continue;
    norm.issue = await createIssue({
      token,
      repo,
      title: issueTitle(norm),
      body: issueBody(norm),
    });
  }
  return saveProject(project);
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

async function loadStarter(): Promise<{ docs: NormDoc[]; pending: string[] }> {
  const docs: NormDoc[] = [];
  const pending: string[] = [];
  for (const law of STARTER) {
    try {
      const doc = await fetchNorm(law);
      if (doc) docs.push(doc);
      else pending.push(law);
    } catch {
      pending.push(law);
    }
  }
  return { docs, pending };
}

function stepsFor(pages: string[], factCount: number, docs: NormDoc[], pending: string[]): Step[] {
  const names = docs.map((doc) => doc.cite).join(", ");
  const waiting = pending.length ? `. ${pending.join(", ")} noch nicht im Katalog` : "";
  const extra = pages.slice(1, 4).join(", ");
  return [
    { title: "Seite lesen", detail: `${pages.length} Seiten${extra ? `, darunter ${extra}` : ""}`, state: "done" },
    { title: "Fakten ziehen", detail: `${factCount} Fakten, auch nur eventuell relevante`, state: "done" },
    { title: "Normen laden", detail: `RISmax /norm: ${names}${waiting}`, state: "done" },
    { title: "Urteil", detail: "Zuerst die Zusammenfassung. Bei Unsicherheit die Seite im Detail.", state: "done" },
    { title: "Bericht und law.lock", detail: "Befunde, Nachfragen, gespeicherte Antworten", state: "done" },
  ];
}

async function rejudge(project: Project): Promise<Project> {
  const loaded = project.catalog?.length
    ? { docs: project.catalog.map((entry) => ({ ...entry, text: "", inForce: true })), pending: [] as string[] }
    : await loadStarter();
  const evidence = evidenceForJudge(project);
  const judged = judgeCatalog(evidence, loaded.docs, project.answers);
  project.norms = keepIssues(judged.findings, project.norms);
  project.pending = judged.pending;
  if (!project.catalog?.length) project.catalog = catalogOf(loaded.docs);
  return saveProject(project);
}

function evidenceForJudge(project: Project): Evidence {
  const facts = project.facts.map((fact) => normalizeFact(fact)).filter((fact) => fact.status !== "verworfen");
  const button = facts.some((fact) => fact.id === "bestellbutton") ? project.snapshot?.button : undefined;
  return {
    kind: project.kind,
    source: project.source,
    label: project.label,
    pages: project.pages,
    text: facts.map((fact) => fact.text).join("\n"),
    buttons: button ? [button] : [],
    facts,
    isShop: facts.some((fact) => fact.id === "shop"),
    collectsEmail: facts.some((fact) => fact.id === "email"),
    hasPrivacy: facts.some((fact) => fact.id === "datenschutz"),
    hasImpressum: facts.some((fact) => fact.id === "impressum"),
    hasTerms: facts.some((fact) => fact.id === "agb"),
    hasWithdrawal: facts.some((fact) => fact.id === "widerruf"),
    privacyOmitsEmail: facts.some((fact) => fact.id === "datenschutz-email"),
    providerMismatch: facts.some((fact) => fact.id === "anbieter-abweichung"),
    provider: project.snapshot?.provider,
    controller: project.snapshot?.controller,
  };
}

function catalogOf(docs: NormDoc[]): CatalogEntry[] {
  return docs.map(({ id, cite, heading, ikra, url }) => ({ id, cite, heading, ikra, url }));
}

function keepIssues(findings: Finding[], previous: Finding[]): Finding[] {
  return findings.map((finding) => {
    const prior = previous.find((item) => item.cite === finding.cite);
    if (!prior) return finding;
    return { ...finding, issue: prior.issue ?? finding.issue, pr: prior.pr ?? finding.pr };
  });
}

function issueTitle(norm: Finding): string {
  return `law.lock: ${norm.cite} – ${norm.heading}`;
}

function issueBody(norm: Finding): string {
  return [
    `Paragraf: ${norm.cite}`,
    `Startdatum: ${norm.ikra}`,
    `Fundstelle: ${norm.where ?? "–"}`,
    `Quelle: ${norm.url}`,
    `Erwartet: ${norm.expected ?? norm.detail ?? ""}`,
    "",
    "Könnte betreffen. Kein Rechtsrat.",
  ].join("\n");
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
