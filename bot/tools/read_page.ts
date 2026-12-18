import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { getPages } from "../lib/store.js";

const SLICE = 12000;

export default defineTool({
  description:
    "Liest eine gelesene Seite (Website) oder Datei (Repo) im Detail. Formularfelder und Buttons stehen als " +
    "[Feld …] und [Button: …] im Text. Lange Seiten seitenweise mit offset aus next_offset.",
  effect: "read",
  inputSchema: z.object({
    projectId: z.string(),
    path: z.string().describe("Pfad wie in project_overview.pages"),
    offset: z.number().int().min(0).optional(),
  }),
  async execute({ projectId, path, offset = 0 }) {
    const pages = await getPages(projectId);
    const page = pages.find((item) => item.path === path)
      ?? pages.find((item) => item.path.toLowerCase().replace(/\/+$/, "") === path.toLowerCase().replace(/\/+$/, ""));
    if (!page) return { error: `Seite ${path} nicht gelesen`, pages: pages.map((item) => item.path) };
    const text = page.text.slice(offset, offset + SLICE);
    const next = offset + SLICE < page.text.length ? offset + SLICE : null;
    return { path: page.path, offset, next_offset: next, total_chars: page.text.length, text };
  },
});
