import type { Step } from "./types.js";

// Der Webserver (server.ts) startet Läufe beim Agenten über dessen HTTP-Schnittstelle.
// Der Agent läuft als eigener Prozess: lokal `npm run agent`, im Pod als zweiter Container.
const base = (process.env.LAWLOCK_AGENT_URL ?? "http://127.0.0.1:3000").replace(/\/+$/, "");

// Ein Lauf darf dauern: Recherche in RISmax, Prüfer je Norm, Gegenprüfung.
const RUN_TIMEOUT_MS = Number(process.env.LAWLOCK_AGENT_TIMEOUT_MS ?? 15 * 60 * 1000);

type StreamEvent = {
  type: string;
  data?: Record<string, unknown>;
};

export type AgentResult = {
  ok: boolean;
  sessionId?: string;
  reply: string;
  error?: string;
};

// Was der Fortschritt zu einem Werkzeug anzeigt. Unbekannte Werkzeuge erscheinen nicht.
const TOOL_STEPS: Record<string, string> = {
  project_overview: "Zusammenfassung lesen",
  read_page: "Seiten im Detail lesen",
  search_pages: "Seiten durchsuchen",
  rismax_search: "In RISmax recherchieren",
  rismax_norm: "Normtext laden",
  rismax_doc: "Dokument lesen",
  rismax_norm_diff: "Fassungen vergleichen",
  report_finding: "Befund melden",
  ask_user: "Nachfrage stellen",
  delta_rows: "Neue Normen laden",
  judge_change: "Neue Normen bewerten",
  finish_run: "Bericht abschließen",
};

function headers(): Record<string, string> {
  const result: Record<string, string> = { "content-type": "application/json" };
  const token = process.env.AGENT_SDK_BEARER_TOKEN;
  if (token) result.authorization = `Bearer ${token}`;
  return result;
}

function toolKey(name: string): string | undefined {
  return Object.keys(TOOL_STEPS).find((key) => name === key || name.endsWith(`_${key}`) || name.endsWith(`__${key}`));
}

function describe(args: unknown): string {
  if (!args || typeof args !== "object") return "";
  const value = args as Record<string, unknown>;
  const pick = value.cite ?? value.law ?? value.q ?? value.path ?? value.pattern ?? value.heading ?? value.id;
  return typeof pick === "string" ? pick.slice(0, 80) : "";
}

// Startet eine Sitzung mit `message` und folgt ihrem Ereignis-Stream bis zum Ende des Zugs.
export async function runAgent(message: string, title: string, onStep?: (step: Step) => void): Promise<AgentResult> {
  const step = (title: string, detail: string, state: Step["state"]) => onStep?.({ title, detail, state });
  let started: { ok?: boolean; sessionId?: string; message?: string; error?: string };
  try {
    const response = await fetch(`${base}/v1/session`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ message, title }),
      signal: AbortSignal.timeout(30000),
    });
    started = (await response.json()) as typeof started;
    if (!response.ok || !started.sessionId) {
      return { ok: false, reply: "", error: started.message ?? started.error ?? `Agent antwortet ${response.status}` };
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, reply: "", error: `Agent nicht erreichbar unter ${base} (${reason}). Läuft \`npm run agent\`?` };
  }

  const sessionId = started.sessionId;
  step("Agent", "Sitzung gestartet", "active");
  const counts = new Map<string, number>();
  let reply = "";
  try {
    const response = await fetch(`${base}/v1/session/${sessionId}/stream?startIndex=0`, {
      headers: headers(),
      signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
    });
    if (!response.ok || !response.body) return { ok: false, sessionId, reply, error: `Stream antwortet ${response.status}` };
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(chunk, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        if (!line) continue;
        let event: StreamEvent;
        try {
          event = JSON.parse(line) as StreamEvent;
        } catch {
          continue;
        }
        const data = event.data ?? {};
        if (event.type === "actions.requested") {
          for (const call of (data.calls as { toolName?: string; args?: unknown }[] | undefined) ?? []) {
            const key = toolKey(call.toolName ?? "");
            if (!key) continue;
            const label = TOOL_STEPS[key] ?? key;
            counts.set(label, (counts.get(label) ?? 0) + 1);
            step(label, `${counts.get(label)}× · ${describe(call.args)}`, "active");
          }
        } else if (event.type === "subagent.called") {
          step("Prüfer", String(data.description ?? data.name ?? "arbeitet"), "active");
        } else if (event.type === "message.completed" && !data.parentCallId) {
          reply = String(data.text ?? reply);
        } else if (event.type === "turn.completed") {
          for (const label of counts.keys()) step(label, `${counts.get(label)}×`, "done");
          step("Agent", "fertig", "done");
          return { ok: true, sessionId, reply: String(data.result ?? reply) };
        } else if (event.type === "turn.failed" || event.type === "session.failed") {
          step("Agent", String(data.message ?? "fehlgeschlagen"), "done");
          return { ok: false, sessionId, reply, error: String(data.message ?? "Lauf fehlgeschlagen") };
        }
      }
    }
    return { ok: false, sessionId, reply, error: "Stream endete vor dem Ende des Zugs" };
  } catch (error) {
    return { ok: false, sessionId, reply, error: error instanceof Error ? error.message : String(error) };
  }
}
