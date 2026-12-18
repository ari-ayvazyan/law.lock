const app = document.querySelector("#app");
const head = document.querySelector("#head");
const toastBox = document.querySelector("#toast");

const state = {
  projects: [],
  github: null,
  current: sessionStorage.getItem("lawlock-project") || "",
  route: "",
  hash: "",
};

const sections = [
  ["report", "Bericht"],
  ["delta", "Änderungen"],
  ["angaben", "Angaben"],
];

// Fakten, die der Scan aus anderen ableitet. Aus ihnen entstehen Nachfragen.
const derived = new Set(["datenschutz-email", "newsletter-luecke", "impressum-fehlt", "agb-fehlt", "anbieter-abweichung"]);

const REPLAY = "BGBl. I Nr. 59/2026";

async function boot() {
  try {
    await refresh();
  } catch (failure) {
    app.innerHTML = `<h1>law.lock ist gerade nicht erreichbar.</h1><p class="lede">${esc(friendly(failure))}</p>`;
    return;
  }
  window.addEventListener("hashchange", render);
  render();
}

async function refresh() {
  state.projects = await api("/api/projects");
  state.github = await api("/api/github").catch(() => null);
  if (!state.projects.some((item) => item.id === state.current)) {
    state.current = state.projects[0]?.id ?? "";
  }
}

function render() {
  const route = location.hash.replace(/^#/, "") || "/";
  let [path, id, anchor] = route.split("/").filter(Boolean);
  if (path === "feedback" || path === "lock") path = "angaben";
  if (path === "run" || path === "github" || path === "change") path = "report";
  if (path === "replay") path = "delta";
  if (!path || path === "projects") path = "home";
  const scoped = sections.some(([key]) => key === path);
  if (!scoped && path !== "repos") path = "home";

  let project;
  if (scoped) {
    project = id ? state.projects.find((item) => item.id === id) : state.projects.find((item) => item.id === state.current);
    if (project) select(project.id);
  }

  drawChrome(path, project);
  if (!scoped) app.innerHTML = home(path === "repos" ? "repo" : "website");
  else if (!project) app.innerHTML = missing();
  else app.innerHTML = projectHead(path, project) + views[path](project);
  bind(app);

  const label = sections.find(([key]) => key === path)?.[1];
  document.title = project ? `${label} · ${project.label} · law.lock` : "law.lock";

  const key = `${path}/${project?.id ?? ""}`;
  if (key !== state.route) window.scrollTo(0, 0);
  if (anchor && location.hash !== state.hash) {
    const node = document.getElementById(anchor);
    node?.scrollIntoView({ block: "start" });
    node?.querySelector("input")?.focus({ preventScroll: true });
  }
  state.route = key;
  state.hash = location.hash;
}

function drawChrome(path, project) {
  const parts = [];
  if (project && state.projects.length > 1) {
    const options = state.projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project.id ? "selected" : ""}>${esc(item.label)}</option>`).join("");
    parts.push(`<label class="switch"><span class="sr">Projekt wechseln</span><select id="switch">${options}</select></label>`);
  }
  if (path !== "home" && path !== "repos") parts.push(`<a class="ghost small" href="#/">Neue Prüfung</a>`);
  head.innerHTML = parts.join("");
  head.querySelector("#switch")?.addEventListener("change", (event) => {
    location.hash = `#/${path}/${event.target.value}`;
  });
}

const views = { report, delta, angaben };

/* Start */

function home(tab) {
  return `
    <h1>Welche Normen betreffen deine App?</h1>
    <p class="lede">Gib eine Website oder ein Repo an. law.lock liest die Unterseiten mit, auch Datenschutz, Impressum und Kasse, und meldet, was davon abweichen könnte. Kein Rechtsrat.</p>
    <nav class="tabs" aria-label="Eingang">
      <a href="#/" ${tab === "website" ? `aria-current="page"` : ""}>Website</a>
      <a href="#/repos" ${tab === "repo" ? `aria-current="page"` : ""}>GitHub-Repo</a>
    </nav>
    ${tab === "website" ? urlPane() : repoPane()}
    ${projectList()}`;
}

function urlPane() {
  return `
    <form id="scan" novalidate>
      <label class="field" for="target">Adresse der Website</label>
      <div class="row">
        <input id="target" name="target" type="text" inputmode="url" autocomplete="url" autocapitalize="off" spellcheck="false" placeholder="mein-shop.at" aria-describedby="scan-error" />
        <button class="primary" type="submit">Prüfen →</button>
      </div>
      <div class="progress" id="progress" hidden>
        <div class="progress-bar"></div>
        <ol class="steps" id="steps"><li class="active"><b>Verbinden</b></li></ol>
      </div>
      <p class="error" id="scan-error" role="alert"></p>
      <p class="hint">Der Bericht liegt bei uns, ein GitHub-Konto brauchst du nicht. Zum Ausprobieren: <button type="button" class="linkish" id="sample">Beispiel-Shop prüfen</button></p>
    </form>`;
}

function repoPane() {
  const github = state.github;
  if (!github?.configured || !github.installationId) {
    const action = github?.installUrl
      ? `<p><a class="primary" href="${esc(github.installUrl)}">GitHub-App installieren</a></p>`
      : `<p>Der Repo-Eingang ist auf diesem Server noch nicht eingerichtet.</p>
         <details><summary>Für Betreiber</summary><p class="hint">Setze GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY und GITHUB_APP_SLUG und starte den Server neu.</p></details>`;
    return `
      <div class="two">
        <div>
          <h2>Repo verbinden</h2>
          <p>law.lock liest den Code über eine GitHub-App. Danach wählst du hier das Repo aus. Die Website-Prüfung läuft auch ohne App.</p>
          ${action}
        </div>
        <div>
          <p class="kicker">Rechte der App</p>
          <dl class="rights">
            <dt>Contents</dt><dd>Code lesen, law.lock schreiben</dd>
            <dt>Issues</dt><dd>Befunde melden, ohne Doppelte</dd>
            <dt>Pull requests</dt><dd>Vorschläge an einer Stelle. Nie gemergt</dd>
          </dl>
        </div>
      </div>`;
  }
  const rows = (github.repos ?? []).map((repo) => `
    <tr>
      <td data-label="Repo"><b>${esc(repo.name)}</b><div class="hint">${esc(repo.language || "–")} · Branch ${esc(repo.branch)} · ${repo.tests ? "Tests vorhanden" : "kein Testlauf gefunden"}</div></td>
      <td data-label="Ergebnis">${repo.tests ? "Issue, bei eindeutiger Lösung auch PR" : "nur Issues"}</td>
      <td data-label=""><button class="primary" data-scan="${esc(repo.name)}">Prüfen →</button></td>
    </tr>`).join("");
  return `
    <p class="hint">GitHub-App installiert${github.account ? ` auf „${esc(github.account)}“` : ""}.</p>
    <table class="stack"><tbody>${rows || `<tr><td colspan="3">Die App hat noch kein Repo freigegeben.</td></tr>`}</tbody></table>`;
}

function projectList() {
  if (!state.projects.length) return "";
  return `
    <h2 class="section">Deine Projekte</h2>
    <table class="stack">
      <thead><tr><th>Projekt</th><th>Stand</th><th>Zuletzt geprüft</th></tr></thead>
      <tbody>${state.projects.map((project) => `<tr>
        <td data-label="Projekt"><a class="strong" href="#/report/${esc(project.id)}">${esc(project.label)}</a><div class="hint">${kindLabel(project)} · ${esc(shortSource(project))}</div></td>
        <td data-label="Stand">${stand(project)}</td>
        <td data-label="Zuletzt geprüft">${fmtDate(project.checked)}</td>
      </tr>`).join("")}</tbody>
    </table>`;
}

/* Projekt */

function projectHead(path, project) {
  const open = openCount(project);
  const changes = (project.lastDelta ?? []).filter((row) => row.verdict === "koennte_betreffen").length;
  const counts = { report: open, delta: changes };
  return `
    <header class="phead">
      <div>
        <p class="kicker">${kindLabel(project)} · ${count(project.pages.length, "Seite", "Seiten")} gelesen · zuletzt ${fmtDateTime(project.checked)}</p>
        <h1>${esc(project.label)}</h1>
      </div>
      <button class="ghost" id="rescan" data-source="${esc(project.source)}">Erneut prüfen</button>
    </header>
    <nav class="tabs" aria-label="Projekt">
      ${sections.map(([key, label]) => `<a href="#/${key}/${esc(project.id)}" ${key === path ? `aria-current="page"` : ""}>${label}${counts[key] ? ` <span class="count">${counts[key]}</span>` : ""}</a>`).join("")}
    </nav>`;
}

function missing() {
  return `<h1>Dieses Projekt gibt es nicht.</h1><p><a class="primary" href="#/">Zur Übersicht</a></p>`;
}

/* Bericht */

function report(project) {
  const hits = project.norms.filter((norm) => norm.verdict === "koennte_betreffen");
  const asks = project.norms.filter((norm) => norm.verdict === "nachfrage");
  const done = project.norms.filter((norm) => norm.verdict === "ok");
  const open = project.norms.filter((norm) => norm.verdict === "offen");
  const facts = activeFacts(project);
  const nothing = hits.length + asks.length === 0;
  return `
    <div class="layout">
      <div>
        <h2 class="summary">${nothing ? "Nichts offen" : summary(hits.length, asks.length)}</h2>
        <p class="hint">„Könnte betreffen“ ist ein Hinweis, kein Rechtsrat.</p>
        ${nothing ? `<article class="card"><p>In den gelesenen Seiten steht nichts, das eine Norm eindeutig zu verfehlen scheint.</p></article>` : ""}
        ${hits.map((norm) => hitCard(project, norm)).join("")}
        ${asks.map((norm) => askCard(norm)).join("")}
        ${open.length ? `<details><summary>${open.length} nicht geprüft</summary>${open.map((norm) => `<article class="card quiet"><h3>${esc(title(norm))}</h3><p>${esc(norm.detail || norm.expected || "In den gelesenen Seiten nicht gesehen.")}</p></article>`).join("")}</details>` : ""}
        ${done.length ? `<details><summary>${done.length} erledigt</summary><div class="card quiet">${done.map((norm) => doneRow(project, norm)).join("")}</div></details>` : ""}
      </div>
      <aside class="side">
        <h3>Erkannt</h3>
        <ul>${facts.slice(0, 8).map((fact) => `<li>${esc(fact.text)}</li>`).join("") || "<li>Nichts.</li>"}</ul>
        <p><a href="#/angaben/${esc(project.id)}">${facts.length > 8 ? `Alle ${facts.length} Angaben` : "Angaben korrigieren"} →</a></p>
        <h3>law.lock</h3>
        <p class="hint">${project.linkedRepo ? `Gehört ins Repo ${esc(project.linkedRepo)}.` : project.kind === "repo" ? "Liegt im Repo." : "Liegt bei uns."} Die Datei hält fest, welche Normen das Projekt betreffen.</p>
        <p><a class="ghost small" href="/api/projects/${esc(project.id)}/lock" download="law.lock">law.lock herunterladen</a></p>
      </aside>
    </div>`;
}

function hitCard(project, norm) {
  const repo = project.linkedRepo || (project.kind === "repo" ? project.label : "");
  const note = norm.issue
    ? `Gemeldet als <a href="https://github.com/${esc(repo)}/issues/${norm.issue}" target="_blank" rel="noreferrer">Issue #${norm.issue} ↗</a>`
    : repo
      ? "Das Issue folgt, sobald die GitHub-App im Repo schreiben darf."
      : `Ein Issue entsteht, sobald ein Repo angehängt ist. <a href="#/angaben/${esc(project.id)}/repo">Repo anhängen</a>`;
  return `
    <article class="card">
      <div class="card-head"><h3>${esc(title(norm))}</h3><span class="badge hot">könnte betreffen</span></div>
      <dl class="meta">
        <dt>Fundstelle</dt><dd>${esc(norm.where || "–")}</dd>
        <dt>Fassung ab</dt><dd>${fmtDate(norm.ikra) || "–"}</dd>
        <dt>Erwartet</dt><dd>${esc(norm.expected || "–")}</dd>
        ${norm.url ? `<dt>Quelle</dt><dd><a href="${esc(norm.url)}" target="_blank" rel="noreferrer">Normtext auf RISmax ↗</a></dd>` : ""}
      </dl>
      ${norm.snippet ? `<pre class="mono">${esc(norm.snippet.replace(/\s+/g, " ").trim())}</pre>` : ""}
      <p class="hint">${note}</p>
      ${answerBlock(norm)}
    </article>`;
}

function askCard(norm) {
  const detail = norm.detail && norm.detail !== norm.heading ? `<p>${esc(norm.detail)}</p>` : "";
  return `
    <article class="card">
      <div class="card-head"><h3>${esc(norm.heading)}</h3><span class="badge ask">Nachfrage</span></div>
      ${detail}
      ${answerBlock(norm)}
    </article>`;
}

function answerBlock(norm) {
  if (!norm.choices?.length || !norm.topic) return "";
  const id = `note-${norm.topic}`;
  return `
    <div class="answer" data-topic="${esc(norm.topic)}">
      <p class="field" id="q-${esc(norm.topic)}">Deine Antwort</p>
      <div class="choices" role="group" aria-labelledby="q-${esc(norm.topic)}">
        ${norm.choices.map((choice) => `<button type="button" data-choice="${esc(choice.id)}" data-label="${esc(choice.label)}">${esc(choice.label)}</button>`).join("")}
      </div>
      <details class="note">
        <summary>Notiz dazu</summary>
        <label class="sr" for="${esc(id)}">Notiz</label>
        <textarea id="${esc(id)}" placeholder="z. B. steht im Footer, den der Scan nicht als eigene Seite gesehen hat"></textarea>
        <p class="hint">Die Notiz wird gespeichert, sobald du eine Antwort wählst.</p>
      </details>
    </div>`;
}

function doneRow(project, norm) {
  const answer = (project.answers ?? []).find((item) => !item.expired && answerFits(item, norm));
  const topic = answer?.topic;
  return `
    <div class="line">
      <div><b>${esc(title(norm))}</b>${answer ? `<div class="hint">Deine Antwort: „${esc(answer.label)}“${answer.text ? ` · ${esc(answer.text)}` : ""}</div>` : `<div class="hint">In den gelesenen Seiten erfüllt.</div>`}</div>
      ${answer ? `<button class="ghost small" data-unanswer="${esc(topic)}">Antwort zurücknehmen</button>` : ""}
    </div>`;
}

// Erledigte Normen tragen kein Thema mehr. Dann passt die Antwort über die Norm, für die sie gilt.
function answerFits(answer, norm) {
  if (answer.topic === (norm.topic ?? norm.id)) return true;
  return String(answer.validFor ?? "").split("@")[0].trim() === norm.cite;
}

/* Angaben */

function angaben(project) {
  const facts = project.facts.map((fact) => ({ ...fact, status: fact.status || "aktiv" }));
  const seen = facts.filter((fact) => !derived.has(fact.id));
  const flagged = facts.filter((fact) => derived.has(fact.id));
  const answers = project.answers ?? [];
  const connected = Boolean(state.github?.configured && state.github.installationId);
  const repoStatus = project.linkedRepo
    ? connected
      ? `Verknüpft mit ${esc(project.linkedRepo)}. Befunde werden dort als Issue gemeldet.`
      : `Verknüpft mit ${esc(project.linkedRepo)}. Issues entstehen erst, wenn die law.lock-App auf GitHub installiert ist.${state.github?.installUrl ? ` <a href="${esc(state.github.installUrl)}">App installieren</a>` : ""}`
    : "Kein Repo verknüpft. Die Website bleibt die Quelle, das Repo bekommt die Issues und law.lock.";
  return `
    <article class="card">
      <h2>Erkannt</h2>
      <p class="hint">Das hat der Scan gelesen. Stimmt etwas nicht, verwirf es: Der Bericht wird sofort neu bewertet, und der Fakt bleibt auch beim nächsten Lauf verworfen.</p>
      ${seen.map(factRow).join("") || "<p>Noch nichts.</p>"}
      ${flagged.length ? `<h3 class="sub">Auffälligkeiten</h3><p class="hint">Aus diesen entstehen Nachfragen im Bericht.</p>${flagged.map(factRow).join("")}` : ""}
      <form id="add-fact">
        <label class="field" for="fact-text">Fakt ergänzen</label>
        <div class="row">
          <input id="fact-text" name="text" placeholder="z. B. verkauft auch an Unternehmer" />
          <button class="ghost" type="submit">Hinzufügen</button>
        </div>
      </form>
      <details>
        <summary>${count(project.pages.length, "gelesene Seite", "gelesene Seiten")}</summary>
        <p class="pages">${project.pages.map((page) => `<span>${esc(page)}</span>`).join("")}</p>
      </details>
    </article>
    <article class="card">
      <h2>Deine Antworten</h2>
      <p class="hint">Eine Antwort gilt, bis sich die Fassung der Norm ändert. Danach fragt law.lock neu.</p>
      ${answers.map((answer) => answerRow(project, answer)).join("") || `<p>Noch keine. Antworten gibst du an den Karten im <a href="#/report/${esc(project.id)}">Bericht</a>.</p>`}
    </article>
    <article class="card">
      <h2>Einstellungen</h2>
      <form id="rename">
        <label class="field" for="label">Name</label>
        <div class="row">
          <input id="label" name="label" value="${esc(project.label)}" required />
          <button class="ghost" type="submit">Speichern</button>
        </div>
        <p class="hint">Quelle: ${esc(project.source)}</p>
      </form>
      ${project.kind === "repo" ? "" : `
      <form id="repo">
        <label class="field" for="repo-name">Repo für Issues</label>
        <div class="row">
          <input id="repo-name" name="repo" placeholder="owner/repo" value="${esc(project.linkedRepo || "")}" pattern="[A-Za-z0-9_.\\-]+/[A-Za-z0-9_.\\-]+" autocapitalize="off" spellcheck="false" />
          <button class="ghost" type="submit">Speichern</button>
        </div>
        <p class="hint">${repoStatus}</p>
      </form>`}
      <div class="setting">
        <div><b>Gesetzesänderungen täglich prüfen</b><div class="hint">${project.deltaOff ? "Ausgeschaltet. Neue Fassungen werden für dieses Projekt nicht abgeglichen." : "Eingeschaltet. Neue Fassungen werden jeden Tag mit diesem Projekt abgeglichen."}</div></div>
        <button class="ghost" id="delta-toggle" data-off="${project.deltaOff ? "1" : ""}" aria-pressed="${project.deltaOff ? "false" : "true"}">${project.deltaOff ? "Einschalten" : "Ausschalten"}</button>
      </div>
      <div class="setting danger-zone">
        <div><b>Projekt löschen</b><div class="hint">Löscht Bericht, Angaben und Antworten. Das lässt sich nicht rückgängig machen.</div></div>
        <button class="danger" id="delete" data-id="${esc(project.id)}">Löschen</button>
      </div>
    </article>`;
}

function factRow(fact) {
  const off = fact.status === "verworfen";
  return `
    <div class="line ${off ? "off" : ""}">
      <div><b>${esc(fact.text)}</b>${fact.where ? `<div class="hint">${esc(fact.where)}</div>` : ""}${fact.origin === "nutzer" ? `<div class="hint">von dir ergänzt</div>` : ""}</div>
      <button class="ghost small" data-fact="${esc(fact.id)}" data-action="${off ? "keep" : "drop"}">${off ? "Wiederherstellen" : "Verwerfen"}</button>
    </div>`;
}

function answerRow(project, answer) {
  const norm = project.norms.find((item) => answerFits(answer, item));
  const [cite, version] = String(answer.validFor ?? "").split("@").map((part) => part.trim());
  const scope = answer.expired
    ? "verfallen, die Fassung hat sich geändert"
    : version
      ? `gilt für ${esc(cite)}, Fassung ab ${fmtDate(version)}`
      : "gilt bis zur nächsten Änderung";
  return `
    <div class="line ${answer.expired ? "off" : ""}">
      <div><b>${esc(norm ? title(norm) : cite || answer.topic)}</b><div class="hint">„${esc(answer.label)}“${answer.text ? ` · ${esc(answer.text)}` : ""} · ${scope}</div></div>
      <button class="ghost small" data-unanswer="${esc(answer.topic)}">Entfernen</button>
    </div>`;
}

/* Änderungen */

function delta(project) {
  const rows = project.lastDelta ?? [];
  const hits = rows.filter((row) => row.verdict === "koennte_betreffen").length;
  const since = fmtDate(project.deltaSince || project.checked);
  const status = project.deltaOff ? "Die tägliche Prüfung ist ausgeschaltet." : "Wird täglich geprüft.";
  const heading = rows.length
    ? `${count(rows.length, "Änderung", "Änderungen")}, ${hits === 1 ? "1 könnte dich betreffen" : `${hits} könnten dich betreffen`}`
    : project.deltaSince ? `Keine Änderungen bis ${since}` : "Noch nicht geprüft";
  const body = rows.length ? `
    <div class="filters" data-filter>
      ${["alle", "koennte_betreffen", "nachfrage", "nicht_relevant"].map((key, index) => `<button data-filter="${key}" aria-pressed="${index === 0}">${filterLabel(key, rows)}</button>`).join("")}
    </div>
    <table class="stack">
      <thead><tr><th>Norm</th><th>Art</th><th>Gilt ab</th><th>Geändert durch</th><th>Einschätzung</th></tr></thead>
      <tbody>
        ${rows.map((row) => `<tr data-verdict="${esc(row.verdict)}">
          <td data-label="Norm">${row.url ? `<a href="${esc(row.url)}" target="_blank" rel="noreferrer">${esc(row.cite)} ↗</a>` : esc(row.cite)}${row.heading ? `<div class="hint">${esc(row.heading)}</div>` : ""}</td>
          <td data-label="Art"><span class="badge ${esc(row.kind)}">${kindText(row.kind)}</span></td>
          <td data-label="Gilt ab">${fmtDate(row.ikra) || "–"}</td>
          <td data-label="Geändert durch">${esc(row.by || "–")}</td>
          <td data-label="Einschätzung">${verdictText(row.verdict)}${row.note ? `<div class="hint">${esc(row.note)}</div>` : ""}</td>
        </tr>`).join("")}
      </tbody>
    </table>` : `
    <article class="card"><p>${project.deltaSince
      ? "Seit der letzten Prüfung hat sich keine Bundesnorm geändert, die hier auftaucht."
      : "law.lock gleicht neue Fassungen von Bundesnormen mit den Angaben dieses Projekts ab. Bisher gab es noch keinen Lauf."}</p>${project.deltaNote ? `<p class="hint">${esc(project.deltaNote)}</p>` : ""}</article>`;
  return `
    <div class="split">
      <div>
        <h2 class="summary">${heading}</h2>
        <p class="hint">${status} Quelle: RISmax, Bundesnormen${rows.length || project.deltaSince ? "" : `, ab ${since}`}.</p>
      </div>
      <button class="ghost" id="delta-run" data-id="${esc(project.id)}" ${project.deltaOff ? "disabled" : ""}>Jetzt prüfen</button>
    </div>
    ${body}
    <details class="demo">
      <summary>Demo: eine echte Änderung nachspielen</summary>
      <p>Spielt ${REPLAY} an diesem Projekt durch. Der Bericht zeigt danach, was diese Änderung auslöst. Dabei entstehen keine Issues oder PRs.</p>
      <p><button class="ghost" id="replay-run" data-id="${esc(project.id)}">${REPLAY} nachspielen</button></p>
    </details>`;
}

/* Texte */

function count(number, one, many) {
  return `${number} ${number === 1 ? one : many}`;
}

function summary(hits, asks) {
  return `${count(hits, "Befund", "Befunde")}, ${count(asks, "Nachfrage", "Nachfragen")}`;
}

function openCount(project) {
  return project.norms.filter((norm) => norm.verdict === "koennte_betreffen" || norm.verdict === "nachfrage").length;
}

function stand(project) {
  const hits = project.norms.filter((norm) => norm.verdict === "koennte_betreffen").length;
  const asks = project.norms.filter((norm) => norm.verdict === "nachfrage").length;
  const parts = [];
  if (hits) parts.push(`<span class="badge hot">${count(hits, "Befund", "Befunde")}</span>`);
  if (asks) parts.push(`<span class="badge ask">${count(asks, "Nachfrage", "Nachfragen")}</span>`);
  return parts.join(" ") || `<span class="badge added">nichts offen</span>`;
}

function title(norm) {
  if (!norm.heading || norm.heading === norm.cite) return norm.cite;
  return /^(§|Art\.)/.test(norm.cite) ? `${norm.cite} – ${norm.heading}` : norm.heading;
}

function kindLabel(project) {
  return project.kind === "repo" ? "Repo" : "Website";
}

function shortSource(project) {
  return String(project.source).replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function kindText(kind) {
  return { added: "neu", changed: "geändert", removed: "aufgehoben" }[kind] || esc(kind);
}

function verdictText(verdict) {
  return { koennte_betreffen: "könnte betreffen", nachfrage: "Nachfrage", nicht_relevant: "nicht relevant", offen: "nicht geprüft", ok: "erledigt" }[verdict] || esc(verdict);
}

function filterLabel(key, rows) {
  if (key === "alle") return `Alle · ${rows.length}`;
  return `${verdictText(key)} · ${rows.filter((row) => row.verdict === key).length}`;
}

function activeFacts(project) {
  return (project.facts ?? []).filter((fact) => fact.status !== "verworfen");
}

function fmtDate(value) {
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return esc(value ?? "");
  if (String(value).length > 10) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function fmtDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return esc(value ?? "");
  return `${fmtDate(value)}, ${date.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}`;
}

function friendly(failure) {
  const message = failure instanceof Error ? failure.message : String(failure);
  if (/fetch failed|failed to fetch|networkerror|load failed/i.test(message)) return "Keine Verbindung. Bitte versuch es noch einmal.";
  return message || "Das hat nicht geklappt.";
}

function scanError(failure) {
  const message = failure instanceof Error ? failure.message : String(failure);
  // Scheitert der Agent, steht „Agent:“ vorn. Ein „fetch failed“ darin betrifft den Agenten, nicht die Website.
  if (/^Agent:/.test(message)) return "Die Seiten sind gelesen, aber die Prüfung läuft gerade nicht. Bitte versuch es später noch einmal.";
  if (/fetch failed/i.test(message)) return "Die Seite ist nicht erreichbar. Stimmt die Adresse?";
  if (/invalid url/i.test(message)) return "Das ist keine Web-Adresse. Beispiel: mein-shop.at";
  const status = message.match(/antwortet (\d{3})/);
  if (status) return `Die Seite antwortet mit Fehler ${status[1]}. law.lock kann sie so nicht lesen.`;
  return friendly(failure);
}

function normalizeTarget(raw) {
  const value = String(raw ?? "").trim();
  if (!value) throw new Error("Gib die Adresse einer Website ein.");
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("Das ist keine Web-Adresse. Beispiel: mein-shop.at");
  }
  const local = url.hostname === "localhost" || /^[\d.]+$/.test(url.hostname);
  if (!/^https?:$/.test(url.protocol) || (!url.hostname.includes(".") && !local)) {
    throw new Error("Das ist keine Web-Adresse. Beispiel: mein-shop.at");
  }
  return url.href;
}

/* Aktionen */

function bind(root) {
  root.querySelector("#scan")?.addEventListener("submit", submitScan);
  root.querySelector("#sample")?.addEventListener("click", () => {
    root.querySelector("#target").value = `${location.origin}/fixture/shop`;
    root.querySelector("#scan").requestSubmit();
  });
  root.querySelectorAll("[data-scan]").forEach((node) => node.addEventListener("click", () => run(node, () => scan(node.dataset.scan), "Wird geprüft …")));
  root.querySelector("#rescan")?.addEventListener("click", (event) => {
    const button = event.currentTarget;
    run(button, async () => {
      await scan(button.dataset.source, { stay: true, onStep: (step) => { button.textContent = `${step.title} …`; } });
      toast("Neu geprüft.");
    }, "Wird geprüft …");
  });
  root.querySelectorAll("[data-choice]").forEach((node) => node.addEventListener("click", () => {
    const block = node.closest(".answer");
    run(node, () => answer(block.dataset.topic, node.dataset.choice, node.dataset.label, block.querySelector("textarea")?.value ?? ""));
  }));
  root.querySelectorAll("[data-unanswer]").forEach((node) => node.addEventListener("click", () => run(node, async () => {
    await update("/api/feedback/remove", { topic: node.dataset.unanswer });
    toast("Antwort entfernt. Die Frage steht wieder im Bericht.");
  })));
  root.querySelectorAll("[data-fact]").forEach((node) => node.addEventListener("click", () => run(node, async () => {
    const before = openCount(currentProject());
    const project = await update("/api/facts", { id: node.dataset.fact, action: node.dataset.action });
    const after = openCount(project);
    const change = after === before ? "Der Bericht bleibt gleich." : `Im Bericht jetzt ${count(after, "offener Punkt", "offene Punkte")}.`;
    toast(`${node.dataset.action === "drop" ? "Fakt verworfen." : "Fakt wiederhergestellt."} ${change}`);
  })));
  root.querySelector("#add-fact")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = String(new FormData(event.target).get("text") ?? "").trim();
    if (!text) return root.querySelector("#fact-text").focus();
    run(event.submitter, async () => {
      await update("/api/facts", { action: "add", text });
      toast("Fakt ergänzt.");
    });
  });
  root.querySelector("#rename")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const label = String(new FormData(event.target).get("label") ?? "").trim();
    if (!label) return root.querySelector("#label").focus();
    run(event.submitter, async () => {
      await update("/api/project/rename", { label });
      toast("Name gespeichert.");
    });
  });
  root.querySelector("#repo")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const repo = String(new FormData(event.target).get("repo") ?? "").trim();
    if (repo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
      toast("Das Repo muss die Form owner/repo haben.", { error: true });
      return root.querySelector("#repo-name").focus();
    }
    run(event.submitter, async () => {
      await update("/api/project/repo", { repo });
      toast(repo ? `Repo ${repo} verknüpft.` : "Repo entfernt.");
    });
  });
  root.querySelector("#delta-toggle")?.addEventListener("click", (event) => {
    const button = event.currentTarget;
    const off = button.dataset.off !== "1";
    run(button, async () => {
      await update("/api/project/delta", { off });
      toast(off ? "Tägliche Prüfung ausgeschaltet." : "Tägliche Prüfung eingeschaltet.");
    });
  });
  root.querySelector("#delete")?.addEventListener("click", (event) => removeProject(event.currentTarget));
  root.querySelector("#delta-run")?.addEventListener("click", (event) => run(event.currentTarget, async () => {
    const project = await update("/api/delta", {});
    toast(project.lastDelta?.length ? `${count(project.lastDelta.length, "Änderung", "Änderungen")} gefunden.` : "Geprüft. Keine neuen Änderungen.");
  }, "Wird geprüft …"));
  root.querySelector("#replay-run")?.addEventListener("click", (event) => run(event.currentTarget, async () => {
    const project = await update("/api/replay", {}, { render: false });
    location.hash = `#/report/${project.id}`;
    toast(`${REPLAY} nachgespielt. Der Bericht zeigt den Stand danach.`);
  }, "Wird nachgespielt …"));
  root.querySelectorAll("[data-filter] button").forEach((button) => button.addEventListener("click", () => {
    root.querySelectorAll("[data-filter] button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    const key = button.dataset.filter;
    root.querySelectorAll("tbody tr").forEach((row) => {
      row.hidden = key !== "alle" && row.dataset.verdict !== key;
    });
  }));
}

async function submitScan(event) {
  event.preventDefault();
  const form = event.target;
  const input = form.querySelector("#target");
  const error = form.querySelector("#scan-error");
  const progress = form.querySelector("#progress");
  const button = form.querySelector("button[type=submit]");
  error.textContent = "";
  let target;
  try {
    target = normalizeTarget(input.value);
  } catch (failure) {
    error.textContent = failure.message;
    input.focus();
    return;
  }
  button.disabled = true;
  input.readOnly = true;
  button.textContent = "Wird geprüft …";
  progress.hidden = false;
  const steps = [];
  const onStep = (step) => {
    const index = steps.findIndex((item) => item.title === step.title);
    if (index >= 0) steps[index] = step;
    else steps.push(step);
    const list = form.querySelector("#steps");
    if (list) list.innerHTML = steps.map((item) => `<li class="${esc(item.state)}"><b>${esc(item.title)}</b>${item.detail ? ` <span>${esc(item.detail)}</span>` : ""}</li>`).join("");
  };
  try {
    await scan(target, { onStep });
  } catch (failure) {
    if (!form.isConnected) return toast(scanError(failure), { error: true });
    error.textContent = scanError(failure);
    button.disabled = false;
    input.readOnly = false;
    button.textContent = "Prüfen →";
    progress.hidden = true;
    input.focus();
  }
}

async function scan(target, { stay = false, onStep } = {}) {
  const project = await scanStream(target, onStep);
  select(project.id);
  state.projects = [project, ...state.projects.filter((item) => item.id !== project.id)];
  const next = `#/report/${project.id}`;
  if (stay || location.hash === next) render();
  else location.hash = next;
  return project;
}

// Liest den Scan als Strom: eine Zeile JSON je Ereignis, Schritte zuerst, am Ende das Projekt.
async function scanStream(target, onStep) {
  let response;
  try {
    response = await fetch("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ target }),
    });
  } catch {
    throw new Error("Der Server ist nicht erreichbar. Bitte versuch es noch einmal.");
  }
  if (!response.ok || !response.body) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || "Anfrage fehlgeschlagen");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let project;
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ?? "";
    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === "step") onStep?.(event.step);
      if (event.type === "error") throw new Error(event.error);
      if (event.type === "done") project = event.project;
    }
    if (done) break;
  }
  if (!project) throw new Error("Die Prüfung wurde unterbrochen. Bitte versuch es noch einmal.");
  return project;
}

async function answer(topic, choice, label, text) {
  await update("/api/feedback", { topic, choice, label, text });
  toast(`Antwort gespeichert: „${label}“`, {
    action: {
      label: "Rückgängig",
      run: () => run(null, () => update("/api/feedback/remove", { topic })),
    },
  });
}

async function removeProject(button) {
  if (!confirm("Dieses Projekt mit Bericht, Angaben und Antworten löschen?")) return;
  await run(button, async () => {
    const id = button.dataset.id;
    await api("/api/project/delete", { projectId: id });
    state.projects = state.projects.filter((item) => item.id !== id);
    state.current = state.projects[0]?.id ?? "";
    location.hash = "#/";
    toast("Projekt gelöscht.");
  });
}

// Schickt eine Änderung am aktuellen Projekt und zeichnet die Seite neu.
async function update(path, body, options = {}) {
  const project = await api(path, { projectId: state.current, ...body });
  select(project.id);
  state.projects = state.projects.map((item) => item.id === project.id ? project : item);
  if (options.render !== false) render();
  return project;
}

// Sperrt den Knopf, solange die Aktion läuft, und zeigt Fehler als Meldung.
async function run(button, task, busyText) {
  const label = button?.textContent;
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    if (busyText) button.textContent = busyText;
  }
  try {
    return await task();
  } catch (failure) {
    toast(button?.id === "rescan" || button?.dataset.scan ? scanError(failure) : friendly(failure), { error: true });
  } finally {
    if (button?.isConnected) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (busyText) button.textContent = label;
    }
  }
}

let toastTimer;

function toast(text, { action, error = false } = {}) {
  clearTimeout(toastTimer);
  toastBox.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  toastBox.className = `toast show${error ? " bad" : ""}`;
  toastBox.querySelector("button")?.addEventListener("click", () => {
    hideToast();
    action.run();
  });
  toastTimer = setTimeout(hideToast, action || error ? 8000 : 4000);
}

function hideToast() {
  clearTimeout(toastTimer);
  toastBox.className = "toast";
  toastBox.innerHTML = "";
}

function currentProject() {
  return state.projects.find((item) => item.id === state.current);
}

function select(id) {
  state.current = id;
  sessionStorage.setItem("lawlock-project", id);
}

async function api(path, body) {
  let response;
  try {
    response = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch {
    throw new Error("Der Server ist nicht erreichbar. Bitte versuch es noch einmal.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Anfrage fehlgeschlagen");
  return payload;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

boot();
