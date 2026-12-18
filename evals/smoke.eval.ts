import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  cases: [
    {
      id: "feedback",
      async test(t) {
        await t.send("Ruf save_feedback auf. projectId demo, topic alkohol, choice lizenz, label Ich habe eine Lizenz, text vorhanden.");
        t.calledTool("save_feedback");
        t.succeeded();
      },
    },
  ],
});
