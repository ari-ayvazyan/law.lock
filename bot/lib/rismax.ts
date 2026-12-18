import type { ChangeRow, NormDoc } from "./types.js";

const BASE = "https://rismax.at";

type NormJson = {
  id?: string;
  cite?: string;
  heading?: string;
  title?: string;
  ikra?: string;
  url?: string;
  text?: string;
  in_force?: boolean;
  anm?: string;
  bgbl?: string;
  prev?: { id?: string; by?: string };
  provisions?: { norm?: string; id?: string }[];
  amended?: { norm?: string; id?: string }[];
  error?: string;
};

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { accept: "application/json" },
  });
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? `RISmax ${response.status}`);
  }
  return body;
}

export async function fetchNorm(law: string): Promise<NormDoc | null> {
  const params = new URLSearchParams({ law });
  let body: NormJson;
  try {
    body = await getJson<NormJson>(`/norm?${params}`);
  } catch {
    return null;
  }
  if (!body.id || !body.text) return null;
  return {
    id: body.id,
    cite: shortCite(body.cite, law),
    heading: body.heading ?? body.title ?? law,
    ikra: body.ikra ?? "",
    url: body.url ?? `${BASE}/d/${body.id}`,
    text: body.text,
    inForce: body.in_force !== false,
    by: body.anm ?? body.bgbl,
    prevId: body.prev?.id,
  };
}

export async function fetchGazette(law: string): Promise<NormDoc[]> {
  const params = new URLSearchParams({ law });
  const body = await getJson<NormJson>(`/norm?${params}`);
  const listed = [...(body.provisions ?? []), ...(body.amended ?? [])]
    .sort((a, b) => Number(/FAGG/.test(b.norm ?? "")) - Number(/FAGG/.test(a.norm ?? "")))
    .slice(0, 12);
  const docs: NormDoc[] = [];
  const seen = new Set<string>();
  for (const item of listed) {
    const name = item.norm;
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const doc = await fetchNorm(name);
    if (doc) docs.push(doc);
  }
  if (docs.length === 0 && body.id && body.text) {
    const one = await fetchNorm(law);
    if (one) docs.push(one);
  }
  return docs;
}

export async function fetchChanges(since: string): Promise<{
  rows: ChangeRow[];
  total: number;
  logFrom: string | null;
  until: string;
}> {
  const params = new URLSearchParams({
    since,
    limit: "100",
    coll: "Bundesnormen",
  });
  const body = await getJson<{
    changes?: ChangeRow[];
    total?: number;
    log_from?: string | null;
    until?: string;
  }>(`/changes?${params}`);
  return {
    rows: body.changes ?? [],
    total: body.total ?? 0,
    logFrom: body.log_from ?? null,
    until: body.until ?? since,
  };
}

function shortCite(cite: string | undefined, fallback: string): string {
  if (!cite) return fallback;
  return cite.split(" idF ")[0] ?? cite;
}

export const STARTER = ["§ 8 FAGG", "§ 13a FAGG", "Art. 13 DSGVO"];
