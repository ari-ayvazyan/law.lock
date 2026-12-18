import type { Evidence, Fact } from "./types.js";

const ALCOHOL = /\b(alkohol|wein|bier|schnaps|sekt|spirituosen|whisky|whiskey|vinothek|gr[uü]ner veltliner)\b/i;
const SHOP = /\b(warenkorb|kasse|checkout|in den warenkorb|bestellen|preis|€)\b/i;
const WITHDRAW = /vertrag widerrufen|widerruf bestätigen/i;
const EMAIL = /type=["']email["']|e-mail-adresse|e-mail|email/i;
const COMPANY = /([A-ZÄÖÜ][\wäöüÄÖÜß&.\- ]{1,60}?(?:GmbH|AG|e\.U\.|OG|KG))/;
const PAGE_CAP = 24;
const DEPTH_CAP = 2;

const KNOWN = [
  "/datenschutz",
  "/datenschutzerklaerung",
  "/privacy",
  "/impressum",
  "/imprint",
  "/agb",
  "/widerruf",
  "/widerrufsbelehrung",
  "/kontakt",
  "/kasse",
  "/checkout",
  "/warenkorb",
];

const SKIP = /\.(pdf|jpe?g|png|gif|webp|svg|zip|css|js|ico|woff2?|mp4|xml)$/i;

type Page = { path: string; html: string };
type Getter = (href: string) => Promise<string>;

const KNOWN_IDS: Record<string, string> = {
  "verkauft Alkohol": "alkohol",
  "Online-Shop an Verbraucher": "shop",
  "Checkout mit Bestellbutton": "bestellbutton",
  "Kontaktformular erhebt E-Mail": "email",
};

export function normalizeFact(fact: Partial<Fact> & { text: string }): Fact {
  return {
    id: fact.id || KNOWN_IDS[fact.text] || slug(fact.text),
    text: fact.text,
    where: fact.where,
    status: fact.status ?? "aktiv",
    origin: fact.origin ?? "scan",
  };
}

export async function readWebsite(
  start: string,
  get: Getter = fetchText,
  onPage?: (path: string, count: number) => void,
): Promise<Evidence> {
  const root = new URL(start);
  const startHref = canonical(root.href, root) ?? root.href;
  const seen = new Set<string>();
  const pending = new Map<string, number>();
  const pages: Page[] = [];

  const add = (href: string, depth: number) => {
    if (seen.has(href) || depth > DEPTH_CAP) return;
    const previous = pending.get(href);
    if (previous === undefined || depth < previous) pending.set(href, depth);
  };

  const startHtml = await get(startHref);
  seen.add(startHref);
  if (startHtml) pages.push({ path: pathOf(startHref), html: startHtml });
  onPage?.(pathOf(startHref), pages.length);
  for (const link of linksIn(startHtml, root)) add(link, 1);
  for (const href of knownPaths(root)) add(href, 1);
  for (const href of await sitemapLinks(root, get)) add(href, 1);

  while (pages.length < PAGE_CAP && pending.size > 0) {
    const batch = [...pending.entries()].sort(byPriority).slice(0, Math.min(4, PAGE_CAP - pages.length));
    for (const [href] of batch) {
      pending.delete(href);
      seen.add(href);
    }
    const fetched = await Promise.all(batch.map(async ([href, depth]) => {
      try {
        return { href, depth, html: await get(href) };
      } catch {
        return { href, depth, html: "" };
      }
    }));
    for (const result of fetched) {
      if (!isHtml(result.html) || /<title>\s*law\.lock\s*<\/title>/i.test(result.html)) continue;
      pages.push({ path: pathOf(result.href), html: result.html });
      onPage?.(pathOf(result.href), pages.length);
      if (result.depth < DEPTH_CAP) {
        for (const link of linksIn(result.html, root)) add(link, result.depth + 1);
      }
    }
  }

  return evidenceFromHtml(startHref, dedupe(pages));
}

export function evidenceFromHtml(source: string, pages: Page[]): Evidence {
  const buttons = pages.flatMap((page) => extractButtons(page.html, page.path));
  const button = pickButton(buttons);
  const text = pages.map((page) => visibleText(page.html)).join("\n");
  const html = pages.map((page) => page.html).join("\n");
  const privacy = pages.filter((page) => pageKind(page.path) === "privacy");
  const impressum = pages.filter((page) => pageKind(page.path) === "impressum");
  const terms = pages.filter((page) => pageKind(page.path) === "terms");
  const privacyText = privacy.map((page) => visibleText(page.html)).join(" ");
  const impressumText = impressum.map((page) => visibleText(page.html)).join(" ");
  const provider = companyName(impressumText);
  const controller = controllerName(privacyText);
  const collectsEmail = EMAIL.test(html);
  const hasPrivacy = privacy.length > 0;
  const privacyMentionsEmail = /e-mail|email|elektronische post/i.test(privacyText);
  const privacyMentionsNewsletter = /newsletter/i.test(privacyText);
  const siteMentionsNewsletter = pages
    .filter((page) => pageKind(page.path) !== "privacy")
    .some((page) => /newsletter/i.test(page.html));
  const facts = buildFacts({
    text,
    pages,
    button,
    collectsEmail,
    hasPrivacy,
    hasImpressum: impressum.length > 0,
    hasTerms: terms.length > 0,
    hasWithdrawal: WITHDRAW.test(text),
    privacyMentionsEmail,
    privacyMentionsNewsletter,
    siteMentionsNewsletter,
    provider,
    controller,
    privacyWhere: privacy[0]?.path,
    impressumWhere: impressum[0]?.path,
    termsWhere: terms[0]?.path,
  });
  const url = new URL(source);
  return {
    kind: "website",
    source,
    label: url.hostname,
    documents: pages.map((page) => ({ path: page.path, text: readableText(page.html) })),
    pages: pages.map((page) => page.path),
    text,
    buttons: button ? [button] : [],
    facts,
    isShop: facts.some((fact) => fact.id === "shop"),
    collectsEmail,
    hasPrivacy,
    hasImpressum: impressum.length > 0,
    hasTerms: terms.length > 0,
    hasWithdrawal: WITHDRAW.test(text),
    privacyOmitsEmail: collectsEmail && hasPrivacy && !privacyMentionsEmail,
    providerMismatch: Boolean(provider && controller && !sameParty(provider, controller)),
    provider,
    controller,
  };
}

export function evidenceFromCode(label: string, files: { path: string; text: string }[], branch: string): Evidence {
  const buttons: Evidence["buttons"] = [];
  for (const file of files) {
    for (const match of file.text.matchAll(/>([^<]{1,40})</g)) {
      const text = (match[1] ?? "").trim();
      if (!text || text.length > 32) continue;
      if (/weiter|bestellen|kaufen|zahlungspflichtig/i.test(text)) {
        buttons.push({ text, where: file.path, snippet: match[0] });
      }
    }
  }
  const button = pickButton(buttons);
  const pages = files.map((file) => ({ path: file.path, html: file.text }));
  const built = evidenceFromHtml(`https://github.com/${label}`, pages);
  const facts = built.facts.filter((fact) => fact.id !== "impressum-fehlt" && fact.id !== "agb-fehlt");
  return {
    ...built,
    kind: "repo",
    source: label,
    label,
    facts,
    branch,
    files,
    documents: files.map((file) => ({ path: file.path, text: file.text.slice(0, DOC_CAP) })),
    buttons: button ? [button] : [],
  };
}

export function parseTarget(raw: string): { kind: "website" | "repo"; source: string; label: string } {
  const value = raw.trim();
  const github = value.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/);
  if (github) {
    const label = `${github[1]}/${github[2]?.replace(/\.git$/, "")}`;
    return { kind: "repo", source: label, label };
  }
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value)) {
    return { kind: "repo", source: value, label: value };
  }
  const url = new URL(value.includes("://") ? value : `https://${value}`);
  const path = url.pathname.replace(/\/+$/, "");
  return { kind: "website", source: url.href, label: `${url.hostname}${path}` };
}

// Ein Projekt ist eine Quelle: Host und Pfad bei Websites, owner/name bei Repos.
// Schema, www., Query und ein Schrägstrich am Ende zählen nicht. 127.0.0.1 ist localhost.
export function targetKey(kind: "website" | "repo", source: string): string {
  if (kind === "repo") return source.toLowerCase();
  try {
    const url = new URL(source);
    const local = url.hostname === "127.0.0.1" || url.hostname === "[::1]";
    const host = local ? "localhost" : url.hostname.replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "");
    return `${host}${url.port ? `:${url.port}` : ""}${path}`.toLowerCase();
  } catch {
    return source.toLowerCase();
  }
}

export function projectId(key: string): string {
  return slug(key);
}

export function mergeFacts(previous: Fact[] | undefined, scanned: Fact[]): Fact[] {
  const old = (previous ?? []).map((fact) => normalizeFact(fact));
  const rejected = new Set(old.filter((fact) => fact.status === "verworfen").map((fact) => fact.id));
  const next = scanned.map((fact) => ({ ...fact, status: rejected.has(fact.id) ? "verworfen" as const : "aktiv" as const }));
  for (const fact of old.filter((item) => item.origin === "nutzer")) {
    if (!next.some((item) => item.id === fact.id)) next.push(fact);
  }
  return next;
}

function buildFacts(input: {
  text: string;
  pages: Page[];
  button?: Evidence["buttons"][number];
  collectsEmail: boolean;
  hasPrivacy: boolean;
  hasImpressum: boolean;
  hasTerms: boolean;
  hasWithdrawal: boolean;
  privacyMentionsEmail: boolean;
  privacyMentionsNewsletter: boolean;
  siteMentionsNewsletter: boolean;
  provider?: string;
  controller?: string;
  privacyWhere?: string;
  impressumWhere?: string;
  termsWhere?: string;
}): Fact[] {
  const facts: Fact[] = [];
  const push = (id: string, text: string, where?: string) => {
    facts.push({ id, text, where, status: "aktiv", origin: "scan" });
  };
  if (ALCOHOL.test(input.text)) push("alkohol", "verkauft Alkohol");
  if (SHOP.test(input.text) || input.pages.some((page) => pageKind(page.path) === "checkout")) {
    push("shop", "Online-Shop an Verbraucher");
  }
  if (input.button) {
    push("bestellbutton", "Checkout mit Bestellbutton", `${input.button.where} · Button „${input.button.text}“`);
  }
  if (input.collectsEmail) push("email", "Kontaktformular erhebt E-Mail");
  if (input.hasPrivacy) push("datenschutz", "Datenschutzerklärung vorhanden", input.privacyWhere);
  if (input.collectsEmail && input.hasPrivacy && !input.privacyMentionsEmail) {
    push("datenschutz-email", "Die Seite erhebt eine E-Mail, die Datenschutzerklärung nennt das nicht", input.privacyWhere);
  }
  if (input.hasPrivacy && input.privacyMentionsEmail) {
    push("datenschutz-email-ok", "Datenschutzerklärung nennt die erhobene E-Mail", input.privacyWhere);
  }
  if (input.privacyMentionsNewsletter && !input.siteMentionsNewsletter) {
    push("newsletter-luecke", "Datenschutzerklärung nennt einen Newsletter, auf den Seiten kein solches Feld", input.privacyWhere);
  }
  // Stehen beide Namen fest, nennt sie nur der Vergleich weiter unten.
  const compared = Boolean(input.provider && input.controller);
  if (input.hasImpressum && input.provider && !compared) {
    push("impressum", `Impressum nennt den Anbieter: ${input.provider}`, input.impressumWhere);
  } else if (input.hasImpressum) {
    push("impressum", "Impressum vorhanden", input.impressumWhere);
  } else if (facts.some((fact) => fact.id === "shop")) {
    push("impressum-fehlt", "Kein Impressum in den gelesenen Seiten");
  }
  if (input.controller && !compared) push("verantwortlich", `Datenschutzerklärung nennt als Verantwortlichen: ${input.controller}`, input.privacyWhere);
  if (input.provider && input.controller && !sameParty(input.provider, input.controller)) {
    push("anbieter-abweichung", `Impressum nennt ${input.provider}, die Datenschutzerklärung nennt ${input.controller}`);
  } else if (input.provider && input.controller) {
    push("anbieter-gleich", `Anbieter und Verantwortlicher stimmen überein: ${input.provider}`);
  }
  if (input.hasTerms) push("agb", "AGB vorhanden", input.termsWhere);
  else if (facts.some((fact) => fact.id === "shop")) push("agb-fehlt", "Keine AGB in den gelesenen Seiten");
  if (input.hasWithdrawal) push("widerruf", "Rücktrittsfunktion in den Seiten gesehen");
  return facts;
}

function pickButton(buttons: Evidence["buttons"]): Evidence["buttons"][number] | undefined {
  const ranked = buttons
    .map((button) => ({ button, score: buttonScore(button) }))
    .filter((item) => item.score >= 5)
    .sort((a, b) => b.score - a.score || a.button.where.localeCompare(b.button.where) || a.button.text.localeCompare(b.button.text));
  return ranked[0]?.button;
}

function buttonScore(button: Evidence["buttons"][number]): number {
  const where = button.where.toLowerCase();
  const text = button.text.toLowerCase();
  let score = 0;
  if (/kasse|checkout|warenkorb|cart|bestell/.test(where)) score += 6;
  if (/zahlungspflichtig|bestellen|kaufen|zur kasse|weiter/.test(text)) score += 5;
  if (/menü|menu|schließ|close|suche|search|cookie|akzept|newsletter|anmelden/.test(text)) score -= 8;
  if (text.length > 40) score -= 2;
  return score;
}

function extractButtons(html: string, where: string): Evidence["buttons"] {
  const found: Evidence["buttons"] = [];
  const pattern = /<button[^>]*>([\s\S]*?)<\/button>|<input[^>]*type=["']submit["'][^>]*>/gi;
  for (const match of html.matchAll(pattern)) {
    const raw = match[0] ?? "";
    const value = raw.match(/value=["']([^"']+)["']/i)?.[1];
    const text = (value ?? visibleText(match[1] ?? "")).trim();
    if (!text) continue;
    found.push({ text, where, snippet: raw.replace(/\s+/g, " ").trim().slice(0, 180) });
  }
  return found;
}

function pageKind(path: string): string {
  const value = path.toLowerCase();
  if (/datenschutz|privacy/.test(value)) return "privacy";
  if (/impressum|imprint/.test(value)) return "impressum";
  if (/agb|bedingungen|terms/.test(value)) return "terms";
  if (/widerruf|rücktritt|ruecktritt/.test(value)) return "withdrawal";
  if (/kontakt|contact/.test(value)) return "contact";
  if (/kasse|checkout|warenkorb|cart/.test(value)) return "checkout";
  return "other";
}

function companyName(text: string): string | undefined {
  return text.match(COMPANY)?.[1]?.replace(/\s+/g, " ").trim();
}

function controllerName(text: string): string | undefined {
  const named = text.match(/verantwortlicher\s*:\s*([^.]{3,80})/i)?.[1];
  return companyName(named ?? "") ?? companyName(text);
}

function sameParty(left: string, right: string): boolean {
  const a = partyKey(left);
  const b = partyKey(right);
  return a === b || a.includes(b) || b.includes(a);
}

function partyKey(value: string): string {
  return value.toLowerCase().replace(/gmbh|ag|e\.u\.|og|kg|[^a-zäöü0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function linksIn(html: string, root: URL): string[] {
  const hrefs = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((match) => match[1] ?? "");
  const links: string[] = [];
  for (const href of hrefs) {
    const next = canonical(href, root);
    if (next) links.push(next);
  }
  return [...new Set(links)].sort();
}

function knownPaths(root: URL): string[] {
  return KNOWN.map((path) => canonical(path, root)).filter((href): href is string => Boolean(href));
}

async function sitemapLinks(root: URL, get: Getter): Promise<string[]> {
  const found: string[] = [];
  const seeds = [`${root.origin}/sitemap.xml`];
  const seen = new Set<string>();
  while (seeds.length > 0 && seen.size < 4 && found.length < 300) {
    const href = seeds.shift();
    if (!href || seen.has(href)) continue;
    seen.add(href);
    try {
      const xml = await get(href);
      const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => match[1] ?? "");
      for (const loc of locs) {
        if (/sitemap/i.test(loc) && seeds.length < 4) seeds.push(loc);
        const href = canonical(loc, root);
        if (href) found.push(href);
      }
    } catch {
      /* no sitemap */
    }
  }
  return [...new Set(found)].sort();
}

function canonical(href: string, root: URL): string | null {
  try {
    const url = new URL(href, root);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.host !== root.host) return null;
    if (SKIP.test(url.pathname)) return null;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_|fbclid|gclid/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) url.pathname = url.pathname.slice(0, -1);
    return url.href;
  } catch {
    return null;
  }
}

function byPriority(left: [string, number], right: [string, number]): number {
  const score = priority(left[0]) - priority(right[0]) || left[1] - right[1] || left[0].localeCompare(right[0]);
  return score;
}

function priority(href: string): number {
  const path = new URL(href).pathname;
  if (pageKind(path) === "privacy") return 0;
  if (pageKind(path) === "impressum") return 1;
  if (pageKind(path) === "terms") return 2;
  if (pageKind(path) === "withdrawal") return 3;
  if (pageKind(path) === "checkout") return 4;
  if (pageKind(path) === "contact") return 5;
  return 10;
}

function isHtml(text: string): boolean {
  return /<html|<!doctype html|<body|<a\s|<p[\s>]|<button/i.test(text);
}

function dedupe(pages: Page[]): Page[] {
  const seen = new Set<string>();
  const next: Page[] = [];
  for (const page of pages) {
    if (seen.has(page.path)) continue;
    seen.add(page.path);
    next.push(page);
  }
  return next.sort((a, b) => a.path.localeCompare(b.path));
}

const DOC_CAP = 40000;

// Text einer Seite, wie der Agent ihn liest: sichtbarer Text, Formularfelder und Buttons als Marken.
// So sieht der Agent, was die Seite erhebt und wie der Bestellbutton heißt, ohne das HTML zu lesen.
export function readableText(html: string): string {
  const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}=["']([^"']*)["']`, "i"))?.[1];
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<button[^>]*>([\s\S]*?)<\/button>/gi, (_all, inner: string) => ` [Button: ${visibleText(inner)}] `)
    .replace(/<input[^>]*>/gi, (tag) => {
      const type = (attr(tag, "type") ?? "text").toLowerCase();
      if (type === "hidden") return " ";
      if (type === "submit" || type === "button") return ` [Button: ${attr(tag, "value") ?? ""}] `;
      const name = attr(tag, "name") ?? attr(tag, "id") ?? "";
      const hint = attr(tag, "placeholder") ?? attr(tag, "aria-label") ?? "";
      const required = /\srequired/i.test(tag) ? " Pflicht" : "";
      return ` [Feld ${type}${name ? ` name=${name}` : ""}${hint ? ` „${hint}“` : ""}${required}] `;
    })
    .replace(/<textarea[^>]*>/gi, (tag) => ` [Textfeld${attr(tag, "name") ? ` name=${attr(tag, "name")}` : ""}] `)
    .replace(/<select[^>]*>/gi, (tag) => ` [Auswahl${attr(tag, "name") ? ` name=${attr(tag, "name")}` : ""}] `)
    .replace(/<form[^>]*>/gi, (tag) => ` [Formular${attr(tag, "action") ? ` an ${attr(tag, "action")}` : ""}] `)
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|form|header|footer)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
    .slice(0, DOC_CAP);
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchText(href: string): Promise<string> {
  const response = await fetch(href, {
    headers: { "user-agent": "law.lock/0.1" },
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`${href} antwortet ${response.status}`);
  return response.text();
}

function pathOf(href: string): string {
  const url = new URL(href);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return url.pathname;
  return url.pathname === "/" ? url.hostname : `${url.hostname}${url.pathname}`;
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}
