import { docText, verifyIds, type VerifiedDoc } from "./rismax.js";
import { getPages, getProject, updateProject } from "./store.js";
import type { Choice, Finding, PageText, Project, Verdict } from "./types.js";

// Host-Schranke für alles, was der Agent meldet. Der Agent urteilt, der Host prüft nur Belege:
// gibt es die Norm in RISmax, steht das Zitat im Normtext, steht das Seitenzitat auf der Seite.
// Abgelehnte Meldungen gehen mit Grund an den Agenten zurück, der dann nachliest.

export type Rejected = { accepted: false; reason: string };

export type FindingInput = {
  projectId: string;
  cite: string;
  normId: string;
  verdict: "koennte_betreffen" | "ok" | "offen";
  heading: string;
  where?: string;
  element?: string;
  pageQuote?: string;
  absentPattern?: string;
  normQuote?: string;
  expected?: string;
  detail?: string;
  prescribesWording?: boolean;
  topic?: string;
};

export async function recordFinding(input: FindingInput): Promise<{ accepted: true; finding: Finding } | Rejected> {
  const project = await getProject(input.projectId);
  if (!project) return reject("Projekt nicht gefunden");

  const norm = await verifiedNorm(input.normId, input.cite);
  if ("reason" in norm) return norm;

  if (input.verdict === "koennte_betreffen" && !input.normQuote) {
    return reject("normQuote fehlt: zitiere den Satz der Norm, aus dem die Pflicht folgt, wörtlich aus rismax_norm oder rismax_doc.");
  }
  if (input.normQuote) {
    const text = await docText(input.normId).catch(() => "");
    if (!text) return reject(`Normtext von ${input.normId} nicht lesbar. Lies ihn mit rismax_doc und melde erneut.`);
    if (normalize(input.normQuote).length < 15) return reject("normQuote ist zu kurz. Zitiere mindestens einen halben Satz.");
    if (!normalize(text).includes(normalize(input.normQuote))) {
      return reject(`normQuote steht nicht wörtlich im Text von ${input.normId} (Fassung ab ${norm.ikra}). Lies die Norm erneut und zitiere genau.`);
    }
  }

  const pages = await getPages(input.projectId);
  let where = input.where;
  if (input.verdict === "koennte_betreffen" && !input.pageQuote && !input.absentPattern) {
    return reject("Beleg fehlt: pageQuote mit where (etwas steht auf der Seite) oder absentPattern (etwas fehlt auf allen Seiten).");
  }
  if (input.pageQuote) {
    const found = findQuote(pages, input.pageQuote, input.where);
    if (!found) {
      return reject(input.where
        ? `pageQuote steht nicht auf ${input.where}. Lies die Seite mit read_page und zitiere genau.`
        : "pageQuote steht auf keiner gelesenen Seite. Lies die Seite mit read_page und zitiere genau.");
    }
    where = found;
  }
  if (input.absentPattern) {
    const hits = searchPages(pages, input.absentPattern, 3);
    if ("error" in hits) return reject(hits.error);
    if (pages.length === 0) return reject("Keine gelesenen Seiten: ein Fehlen lässt sich nicht belegen.");
    if (hits.matches.length > 0) {
      const first = hits.matches.map((hit) => `${hit.path}: …${hit.context}…`).join(" | ");
      return reject(`absentPattern findet doch etwas: ${first}. Prüfe, ob das Gesuchte wirklich fehlt.`);
    }
  }

  const finding: Finding = {
    cite: input.cite.trim(),
    id: input.normId,
    normId: input.normId,
    ikra: norm.ikra ?? "",
    url: norm.url ?? `https://rismax.at/d/${input.normId}`,
    heading: input.heading.trim(),
    verdict: input.verdict,
    where: where ? [where, input.element].filter(Boolean).join(" · ") : undefined,
    expected: input.expected?.trim() || undefined,
    detail: input.detail?.trim() || (input.absentPattern ? `Auf ${pages.length} gelesenen Seiten nicht gefunden.` : undefined),
    snippet: input.pageQuote,
    pageQuote: input.pageQuote,
    normQuote: input.normQuote,
    prescribesWording: input.prescribesWording,
    topic: input.topic,
  };
  await updateProject(input.projectId, (current) => {
    place(current, finding);
  });
  return { accepted: true, finding };
}

export type QuestionInput = {
  projectId: string;
  topic: string;
  heading: string;
  detail: string;
  choices: Choice[];
  cite?: string;
  normId?: string;
};

export async function recordQuestion(input: QuestionInput): Promise<
  { accepted: true; asked: boolean; answer?: { choice: string; label: string; text: string } } | Rejected
> {
  const project = await getProject(input.projectId);
  if (!project) return reject("Projekt nicht gefunden");
  const topic = slug(input.topic);
  if (!topic) return reject("topic fehlt");
  let norm: VerifiedDoc | undefined;
  if (input.normId) {
    const verified = await verifiedNorm(input.normId, input.cite ?? "");
    if ("reason" in verified) return verified;
    norm = verified;
  }
  const ikra = norm?.ikra;
  let answer = project.answers.find((item) => item.topic === topic && !item.expired);
  const outdated = Boolean(answer?.ikra && ikra && answer.ikra !== ikra);
  if (answer && (outdated || answer.choice === "unklar")) answer = undefined;

  const finding: Finding = {
    cite: input.cite?.trim() || input.heading.trim(),
    id: input.normId ?? topic,
    normId: input.normId,
    ikra: ikra ?? "",
    url: norm?.url ?? "",
    heading: input.heading.trim(),
    verdict: answer ? "ok" : "nachfrage",
    topic,
    detail: input.detail.trim(),
    choices: input.choices,
  };
  await updateProject(input.projectId, (current) => {
    if (outdated) {
      current.answers = current.answers.map((item) => item.topic === topic ? { ...item, expired: true } : item);
    }
    place(current, finding);
  });
  return answer
    ? { accepted: true, asked: false, answer: { choice: answer.choice, label: answer.label, text: answer.text } }
    : { accepted: true, asked: true };
}

export async function recordChange(input: {
  projectId: string;
  id: string;
  verdict: Extract<Verdict, "koennte_betreffen" | "nachfrage" | "nicht_relevant">;
  note: string;
}): Promise<{ accepted: true } | Rejected> {
  const project = await getProject(input.projectId);
  if (!project) return reject("Projekt nicht gefunden");
  if (!project.lastDelta.some((row) => row.id === input.id)) return reject(`Zeile ${input.id} steht nicht in den neuen Normen. Lies sie mit delta_rows.`);
  await updateProject(input.projectId, (current) => {
    current.lastDelta = current.lastDelta.map((row) => row.id === input.id ? { ...row, verdict: input.verdict, note: input.note.trim() } : row);
  });
  return { accepted: true };
}

// Suche über die gelesenen Seiten, für search_pages und für absentPattern.
export function searchPages(pages: PageText[], pattern: string, limit: number):
  { matches: { path: string; context: string }[]; total: number } | { error: string } {
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, "gi");
  } catch {
    return { error: `Ungültiges Muster: ${pattern}` };
  }
  const matches: { path: string; context: string }[] = [];
  let total = 0;
  for (const page of pages) {
    for (const match of page.text.matchAll(regex)) {
      total += 1;
      if (matches.length >= limit) continue;
      const start = Math.max(0, (match.index ?? 0) - 120);
      const end = Math.min(page.text.length, (match.index ?? 0) + match[0].length + 120);
      matches.push({ path: page.path, context: page.text.slice(start, end).replace(/\s+/g, " ") });
      if (match[0].length === 0) break;
    }
  }
  return { matches, total };
}

async function verifiedNorm(normId: string, cite: string): Promise<VerifiedDoc | Rejected> {
  let docs: VerifiedDoc[];
  try {
    docs = await verifyIds([normId]);
  } catch (error) {
    return reject(`RISmax /verify nicht erreichbar: ${error instanceof Error ? error.message : String(error)}. Später erneut melden.`);
  }
  const doc = docs[0];
  if (!doc?.found) return reject(`${normId} ist keine Dokumentnummer in RISmax. Hol die Nummer aus rismax_norm oder rismax_search.`);
  if (cite && doc.abk && !normalize(cite).includes(normalize(doc.abk))) {
    return reject(`${normId} ist ${doc.par ?? ""} ${doc.abk}, nicht „${cite}“. Zitat und Dokumentnummer müssen zusammenpassen.`);
  }
  const number = doc.par?.match(/\d+[a-z]?/i)?.[0];
  if (cite && number && !new RegExp(`(^|\\D)${number}(\\D|$)`, "i").test(cite)) {
    return reject(`${normId} ist ${doc.par} ${doc.abk ?? ""}, das Zitat „${cite}“ nennt eine andere Stelle.`);
  }
  return doc;
}

// Gleiche Norm ersetzt den vorigen Befund, gleiche Nachfrage ebenso. Issue- und PR-Nummern bleiben.
function place(project: Project, finding: Finding): void {
  const same = (item: Finding) => item.cite === finding.cite || Boolean(finding.topic && item.topic === finding.topic);
  const prior = [...project.norms, ...(project.previousNorms ?? [])].find(same);
  if (prior) {
    finding.issue = prior.issue ?? finding.issue;
    finding.pr = prior.pr ?? finding.pr;
  }
  project.norms = [...project.norms.filter((item) => !same(item)), finding];
  if (project.run && !project.run.reported.includes(finding.cite)) project.run.reported.push(finding.cite);
}

function findQuote(pages: PageText[], quote: string, where?: string): string | undefined {
  const wanted = normalize(quote);
  if (wanted.length < 3) return undefined;
  const pick = where ? pages.filter((page) => samePath(page.path, where)) : pages;
  return pick.find((page) => normalize(page.text).includes(wanted))?.path;
}

function samePath(left: string, right: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
  return clean(left) === clean(right);
}

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\u00ad/g, "")
    .replace(/[„“”‟"«»]/g, "\"")
    .replace(/[‚‘’‛']/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function reject(reason: string): Rejected {
  return { accepted: false, reason };
}
