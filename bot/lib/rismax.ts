import type { ChangeRow } from "./types.js";

// RISmax: österreichisches Recht als JSON. Kostenlos, ohne Schlüssel. Beschreibung: https://rismax.at/llms.txt
const BASE = "https://rismax.at";

export type Params = Record<string, string | number | undefined>;

export async function rismax<T = Record<string, unknown>>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const url = `${BASE}${path}${query.size ? `?${query}` : ""}`;
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "law.lock/0.2" },
    signal: AbortSignal.timeout(30000),
  });
  const text = await response.text();
  let body: T & { error?: string };
  try {
    body = JSON.parse(text) as T & { error?: string };
  } catch {
    throw new Error(`RISmax ${response.status}: keine JSON-Antwort`);
  }
  if (!response.ok) throw new Error(body.error ?? `RISmax ${response.status}`);
  return body;
}

export type VerifiedDoc = {
  id: string;
  found: boolean;
  abk?: string;
  par?: string;
  ikra?: string;
  title?: string;
  url?: string;
  ris?: string;
};

// Bestätigt Dokumentnummern. Unbekannte kommen mit found: false zurück.
export async function verifyIds(ids: string[]): Promise<VerifiedDoc[]> {
  if (ids.length === 0) return [];
  const body = await rismax<{ docs?: VerifiedDoc[] }>("/verify", { ids: ids.slice(0, 60).join(",") });
  return (body.docs ?? []).map((doc) => ({ ...doc, found: doc.found !== false }));
}

// Der ganze Normtext eines Dokuments, seitenweise gelesen.
export async function docText(id: string): Promise<string> {
  let text = "";
  let offset: number | undefined = 0;
  for (let page = 0; page < 20 && offset !== undefined; page += 1) {
    const body: { text?: string; next_offset?: number | null } = await rismax(`/doc/${encodeURIComponent(id)}`, {
      section: "text",
      offset,
      limit: 20000,
    });
    text += body.text ?? "";
    offset = body.next_offset ?? undefined;
  }
  return text;
}

export async function fetchChanges(since: string): Promise<{
  rows: ChangeRow[];
  total: number;
  logFrom: string | null;
  until: string;
}> {
  const body = await rismax<{
    changes?: ChangeRow[];
    total?: number;
    log_from?: string | null;
    until?: string;
  }>("/changes", { since, limit: 100, coll: "Bundesnormen" });
  return {
    rows: body.changes ?? [],
    total: body.total ?? 0,
    logFrom: body.log_from ?? null,
    until: body.until ?? since,
  };
}

// Zitat ohne „idF …“: aus „§ 8 FAGG idF BGBl. I Nr. 59/2026 (…)“ wird „§ 8 FAGG“.
export function shortCite(cite: string): string {
  return cite.split(" idF ")[0]?.trim() ?? cite;
}
