import type { Answer, Evidence, Finding, NormDoc, Verdict } from "./types.js";

const PAY = /zahlungspflichtig\s+bestellen/i;

export function judgeCatalog(evidence: Evidence, norms: NormDoc[], answers: Answer[]): {
  findings: Finding[];
  pending: string[];
} {
  const findings: Finding[] = [];
  const pending: string[] = [];
  const byCite = new Map(norms.map((norm) => [norm.cite, norm]));

  const button = byCite.get("§ 8 FAGG");
  if (button) findings.push(judgeButton(evidence, button, answers));

  const withdrawal = byCite.get("§ 13a FAGG");
  if (withdrawal) findings.push(judgeWithdrawal(evidence, withdrawal));

  const privacy = byCite.get("Art. 13 DSGVO");
  if (!privacy) pending.push("Art. 13 DSGVO");
  else if (active(evidence, "email") && !active(evidence, "datenschutz")) findings.push(judgeEmail(privacy, answers));

  if (active(evidence, "datenschutz-email")) findings.push(privacyGap(answers));
  if (active(evidence, "impressum-fehlt")) findings.push(missingPage(answers, "impressum", "Impressum", "Kein Impressum in den gelesenen Seiten. Der Anbieter der Seite ist damit nicht benannt."));
  if (active(evidence, "agb-fehlt")) findings.push(missingPage(answers, "agb", "AGB", "Keine AGB in den gelesenen Seiten. Die Vereinbarung mit dem Anbieter ist damit nicht zu sehen."));
  if (active(evidence, "anbieter-abweichung")) findings.push(providerGap(evidence, answers));
  if (active(evidence, "newsletter-luecke")) findings.push(newsletterGap(answers));

  if (active(evidence, "alkohol")) {
    findings.push(alcoholQuestion(answers));
  }

  return { findings, pending };
}

export function judgeChange(
  row: { cite: string; heading: string; kind: string },
  evidence: Pick<Evidence, "facts" | "text">,
  known: Finding[],
): { verdict: Verdict; note: string } {
  const stored = known.find((item) => item.cite === row.cite);
  if (stored && (stored.verdict === "koennte_betreffen" || stored.verdict === "offen")) {
    return { verdict: "koennte_betreffen", note: "steht in law.lock" };
  }
  const blob = `${row.cite} ${row.heading}`.toLowerCase();
  const alcohol = evidence.facts.some((fact) => fact.text === "verkauft Alkohol");
  if (alcohol && /alkohol|wein|spirituos|gewerbe/.test(blob)) {
    return { verdict: "nachfrage", note: "neu im Feed · Thema Alkohol" };
  }
  const words = evidence.facts.flatMap((fact) => fact.text.toLowerCase().split(/\s+/)).filter((word) => word.length > 4);
  const hit = words.some((word) => blob.includes(word));
  if (!hit) return { verdict: "nicht_relevant", note: "ohne Bezug zur App" };
  return { verdict: "nachfrage", note: "möglicherweise relevant" };
}

function active(evidence: Evidence, id: string): boolean {
  return evidence.facts.some((fact) => fact.id === id && fact.status !== "verworfen");
}

function judgeButton(evidence: Evidence, norm: NormDoc, answers: Answer[]): Finding {
  const base = finding(norm, "Bestellbutton");
  if (!active(evidence, "shop") || evidence.buttons.length === 0) {
    return { ...base, verdict: "offen", detail: "Kein Bestellbutton in den gelesenen Seiten." };
  }
  const match = evidence.buttons.find((button) => PAY.test(button.text));
  if (match) return { ...base, verdict: "ok" };
  if (answered(answers, "bestellbutton")) return { ...base, verdict: "ok" };
  const button = evidence.buttons[0];
  return {
    ...base,
    verdict: "koennte_betreffen",
    topic: "bestellbutton",
    where: button ? `${button.where} · Button „${button.text}“` : undefined,
    expected: "Button vor der Zahlung eindeutig als zahlungspflichtige Bestellung beschriftet",
    snippet: button?.snippet,
    prescribesWording: true,
    choices: [
      { id: "umgesetzt", label: "Schon umgesetzt" },
      { id: "planen", label: "Setzen wir um" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function judgeWithdrawal(evidence: Evidence, norm: NormDoc): Finding {
  const base = finding(norm, "Rücktrittsfunktion");
  if (!active(evidence, "shop")) return { ...base, verdict: "offen" };
  if (evidence.hasWithdrawal) return { ...base, verdict: "ok" };
  return {
    ...base,
    verdict: "offen",
    expected: "Rücktrittsfunktion „Vertrag widerrufen“, Bestätigung „Widerruf bestätigen“",
    detail: "In den gelesenen Seiten keine Rücktrittsfunktion gesehen.",
  };
}

function judgeEmail(norm: NormDoc, answers: Answer[]): Finding {
  const base = finding(norm, "Datenschutzhinweis");
  if (answered(answers, "email")) return { ...base, verdict: "ok" };
  return {
    ...base,
    verdict: "nachfrage",
    topic: "email",
    heading: "Kontaktformular: wofür nutzt ihr die E-Mail?",
    detail: "Das Formular erhebt eine E-Mail. Art. 13 DSGVO verlangt eine Information bei der Erhebung.",
    choices: [
      { id: "antwort", label: "Nur für die Antwort" },
      { id: "newsletter", label: "Auch Newsletter" },
      { id: "unklar", label: "Weiß ich nicht" },
    ],
  };
}

function privacyGap(answers: Answer[]): Finding {
  if (answered(answers, "datenschutz-email")) return quiet("Datenschutz und E-Mail", "datenschutz-email");
  return {
    cite: "Datenschutzerklärung",
    id: "datenschutz-email",
    ikra: "",
    url: "",
    heading: "Erhobene E-Mail fehlt in der Datenschutzerklärung",
    verdict: "nachfrage",
    topic: "datenschutz-email",
    detail: "Die Seite erhebt eine E-Mail. Die Datenschutzerklärung nennt das nicht. Das kann von dem abweichen, was der Anbieter zusagt.",
    choices: [
      { id: "umgesetzt", label: "Steht an anderer Stelle" },
      { id: "planen", label: "Ergänzen wir" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function providerGap(evidence: Evidence, answers: Answer[]): Finding {
  if (answered(answers, "anbieter")) return quiet("Anbieter", "anbieter");
  const fact = evidence.facts.find((item) => item.id === "anbieter-abweichung");
  return {
    cite: "Impressum",
    id: "anbieter",
    ikra: "",
    url: "",
    heading: "Anbieter und Verantwortlicher weichen ab",
    verdict: "nachfrage",
    topic: "anbieter",
    detail: fact?.text ?? "Impressum und Datenschutzerklärung nennen nicht dieselbe Stelle.",
    choices: [
      { id: "umgesetzt", label: "Dieselbe Stelle" },
      { id: "planen", label: "Prüfen wir" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function newsletterGap(answers: Answer[]): Finding {
  if (answered(answers, "newsletter")) return quiet("Newsletter", "newsletter");
  return {
    cite: "Datenschutzerklärung",
    id: "newsletter",
    ikra: "",
    url: "",
    heading: "Newsletter in der Erklärung, nicht auf der Seite",
    verdict: "nachfrage",
    topic: "newsletter",
    detail: "Die Datenschutzerklärung nennt einen Newsletter. Auf den gelesenen Seiten gibt es kein solches Feld.",
    choices: [
      { id: "umgesetzt", label: "Gibt es" },
      { id: "planen", label: "Prüfen wir" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function missingPage(answers: Answer[], topic: string, cite: string, detail: string): Finding {
  if (answered(answers, topic)) return quiet(cite, topic);
  return {
    cite,
    id: topic,
    ikra: "",
    url: "",
    heading: detail,
    verdict: "nachfrage",
    topic,
    detail,
    choices: [
      { id: "umgesetzt", label: "Ist vorhanden" },
      { id: "planen", label: "Legen wir an" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function quiet(heading: string, topic: string): Finding {
  return { cite: heading, id: topic, ikra: "", url: "", heading, verdict: "ok", topic };
}

function alcoholQuestion(answers: Answer[]): Finding {
  if (answered(answers, "alkohol")) {
    return {
      cite: "Alkohol",
      id: "alkohol",
      ikra: "",
      url: "",
      heading: "Verkauf von Alkohol",
      verdict: "ok",
    };
  }
  return {
    cite: "Alkohol",
    id: "alkohol",
    ikra: "",
    url: "",
    heading: "Verkauf von Alkohol",
    verdict: "nachfrage",
    topic: "alkohol",
    detail: "Der Shop verkauft Alkohol. Eine Norm könnte dafür eine Berechtigung verlangen. Ohne deine Antwort legen wir kein Issue an.",
    choices: [
      { id: "lizenz", label: "Ich habe eine Lizenz" },
      { id: "keine", label: "Keine Lizenz" },
      { id: "nein", label: "Betrifft uns nicht" },
    ],
  };
}

function finding(norm: NormDoc, heading: string): Finding {
  return {
    cite: norm.cite,
    id: norm.id,
    ikra: norm.ikra,
    url: norm.url,
    heading,
    verdict: "offen",
  };
}

function answered(answers: Answer[], topic: string): boolean {
  return answers.some((answer) => answer.topic === topic && !answer.expired && answer.choice !== "unklar");
}

export function expireAnswers(answers: Answer[], norms: { cite: string; ikra: string }[]): Answer[] {
  return answers.map((answer) => {
    if (!answer.ikra) return answer;
    const norm = norms.find((item) => item.cite === answer.validFor.split(" @ ")[0]);
    if (norm && norm.ikra && norm.ikra !== answer.ikra) {
      return { ...answer, expired: true };
    }
    return answer;
  });
}
