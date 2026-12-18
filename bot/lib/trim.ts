import type { JsonValue } from "@grok/agent-sdk";

// Kürzt lange Texte in RISmax-Antworten, damit eine Antwort den Kontext nicht füllt.
// Gekürzte Felder tragen einen Hinweis, wie der Rest zu lesen ist.
export function trimLong(value: unknown, max = 15000, hint = "gekürzt, Rest mit rismax_doc und offset lesen"): JsonValue {
  if (typeof value === "string") {
    return value.length > max ? `${value.slice(0, max)} … [${hint}, ${value.length} Zeichen]` : value;
  }
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.map((item) => trimLong(item, max, hint));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, trimLong(item, max, hint)]));
  }
  return null;
}
