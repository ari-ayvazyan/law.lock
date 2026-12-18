import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  description:
    "Versucht, einen Befund „könnte betreffen“ zu widerlegen, bevor er im Bericht bleibt. Übergib projectId und " +
    "den Befund (cite, normId, where, pageQuote oder absentPattern, Begründung).",
});
