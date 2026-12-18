import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  description:
    "Prüft genau eine Norm gegen ein law.lock-Projekt und meldet das Urteil selbst. Übergib projectId, cite, normId " +
    "und die Tatsache der Seite, die die Norm berühren könnte.",
});
