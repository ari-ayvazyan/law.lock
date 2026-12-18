const app = document.querySelector("#app");
const nav = document.querySelector("#nav");
const projectSlot = document.querySelector("#project");

const state = { projects: [], github: null, current: sessionStorage.getItem("lawlock-project") || "" };

const links = [
  ["Prüfen", "home"],
  ["Bericht", "report"],
  ["Delta", "delta"],
  ["Angaben", "angaben"],
  ["Projekte", "projects"],
];

async function boot() {
  await refresh();
  window.addEventListener("hashchange", render);
  render();
}

async function refresh() {
  state.projects = await api("/api/projects");
  state.github = await api("/api/github");
  if (!state.projects.some((item) => item.id === state.current)) {
    state.current = state.projects[0]?.id ?? "";
  }
}

function current() {
  return state.projects.find((item) => item.id === state.current);
}

function render() {
  const route = location.hash.replace(/^#/, "") || "/";
  let [path, id] = route.split("/").filter(Boolean);
  if (path === "feedback" || path === "lock") path = "angaben";
  if (path === "run" || path === "github" || path === "change") path = "report";
  if (path === "replay") path = "delta";
  const project = id ? state.projects.find((item) => item.id === id) : current();
  if (project) select(project.id);
  drawChrome(path || "home", project);
  const view = views[path || "home"] ?? views.home;
  app.innerHTML = view({ project });
  bind(app);
}

function drawChrome(path, project) {
  const active = links.find(([, key]) => key === path)?.[0] || "Prüfen";
  nav.innerHTML = links.map(([label, key]) => {
    const href = key === "home" ? "#/" : key === "projects" ? "#/projects" : project ? `#/${key}/${project.id}` : "#/projects";
    return `<a href="${href}" class="${label === active ? "active" : ""}">${label}</a>`;
  }).join("");
  const options = state.projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project?.id ? "selected" : ""}>${esc(item.label)}</option>`).join("");
  projectSlot.innerHTML = project ? `<span class="dot"></span><select id="switch" aria-label="Projekt">${options}</select>` : "";
  projectSlot.querySelector("#switch")?.addEventListener("change", (event) => {
    const next = event.target.value;
    select(next);
    const section = path === "home" || path === "projects" ? "report" : path;
    location.hash = `#/${section}/${next}`;
  });
}

const views = {
  home: () => scanForm("website"),
  repos: () => scanForm("repo"),
  report: ({ project }) => project ? report(project) : empty("Noch kein Bericht."),
  angaben: ({ project }) => project ? angaben(project) : empty("Noch kein Projekt."),
  delta: ({ project }) => project ? delta(project) : empty("Lege zuerst ein Projekt an."),
  projects: () => projects(),
};

function scanForm(tab) {
  const recent = state.projects.slice(0, 6);
  return `
    <h1>Welche Normen betreffen deine App?</h1>
    <p class="lede">Gib eine Website oder ein Repo an. law.lock liest die Unterseiten mit, auch Datenschutz, Impressum und Kasse, und meldet, was davon abweichen könnte. Kein Rechtsrat.</p>
    <div class="tabs">
      <button data-go="#/" class="${tab === "website" ? "on" : ""}">Website (URL)</button>
      <button data-go="#/repos" class="${tab === "repo" ? "on" : ""}">Repo (GitHub)</button>
    </div>
    ${tab === "website" ? urlPane() : repoPane()}
    ${recent.length ? recentTable(recent) : ""}`;
}

function urlPane() {
  return `
    <form id="scan">
      <label class="field">Website-URL</label>
      <div class="row">
        <input name="target" placeholder="https://" required />
        <button class="primary" type="submit">Prüfen →</button>
      </div>
      <p class="hint">Ohne GitHub: Bericht und law.lock liegen bei uns. Ein Repo kannst du später am Projekt anhängen. <button type="button" class="linkish" id="sample">Beispiel-Shop</button></p>
      <p class="error" id="error"></p>
    </form>`;
}

function repoPane() {
  const github = state.github;
  if (!github?.configured || !github.installationId) {
    return `
      <div class="two" style="margin-top:28px">
        <div>
          <h2>GitHub-App fehlt</h2>
          <p>Installiere die law.lock-App, dann öffnet sich der Repo-Eingang. Der URL-Eingang läuft auch ohne App.</p>
          <p>${github?.installUrl ? `<a class="primary" href="${esc(github.installUrl)}">Repo verbinden</a>` : "Setze GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY und GITHUB_APP_SLUG."}</p>
          <p><a href="#/">Lieber nur die Website prüfen</a></p>
        </div>
        <div>
          <p class="kicker">Rechte der App</p>
          <div class="rights">
            <b>Contents</b><span>Code lesen, law.lock schreiben</span>
            <b>Issues</b><span>Befunde melden, ohne Doppelte</span>
            <b>Pull requests</b><span>Vorschläge an einer Stelle. Nie gemergt</span>
          </div>
        </div>
      </div>`;
  }
  const rows = (github.repos ?? []).map((repo) => `
    <tr>
      <td data-label="Repo"><b>${esc(repo.name)}</b><div class="hint">${esc(repo.language || "–")} · Branch ${esc(repo.branch)} · ${repo.tests ? "Tests vorhanden" : "kein Testlauf gefunden"}</div></td>
      <td data-label="Ausgabe">${repo.tests ? "PR möglich" : "nur Issues"}</td>
      <td data-label=""><button class="primary" data-scan="${esc(repo.name)}">prüfen →</button></td>
    </tr>`).join("");
  return `
    <p class="hint">law.lock-App installiert${github.account ? ` auf Account „${esc(github.account)}“` : ""}.</p>
    <h2>Welches Repo soll law.lock prüfen?</h2>
    <table class="stack"><tbody>${rows || `<tr><td colspan="3">Keine freigegebenen Repos.</td></tr>`}</tbody></table>`;
}

function recentTable(projects) {
  return `
    <h2 class="kicker" style="margin-top:36px">Letzte Prüfungen</h2>
    <table class="stack">
      <thead><tr><th>Quelle</th><th>Eingang</th><th>Zuletzt</th><th>Stand</th></tr></thead>
      <tbody>${projects.map((project) => `<tr>
        <td data-label="Quelle"><a href="#/report/${project.id}">${esc(project.label)}</a></td>
        <td data-label="Eingang">${project.kind === "repo" ? "Repo" : "Website"}</td>
        <td data-label="Zuletzt">${esc(project.checked.slice(0, 10))}</td>
        <td data-label="Stand"><a href="#/report/${project.id}">${stand(project)}</a></td>
      </tr>`).join("")}</tbody>
    </table>`;
}

function report(project) {
  const hits = project.norms.filter((norm) => norm.verdict === "koennte_betreffen");
  const asks = project.norms.filter((norm) => norm.verdict === "nachfrage");
  const done = project.norms.filter((norm) => norm.verdict === "ok");
  const open = project.norms.filter((norm) => norm.verdict === "offen");
  const legal = project.pages.filter((page) => /datenschutz|impressum|agb|widerruf|kasse|checkout|kontakt/i.test(page));
  return `
    <div class="split">
      <div>
        <p class="kicker">Bericht · ${esc(project.label)} · ${project.kind === "repo" ? "Repo" : "Website"} · ${project.pages.length} Seiten</p>
        <h1>${hits.length} Befund, ${asks.length} Nachfrage</h1>
      </div>
      <div class="actions">
        <button class="ghost" id="rescan" data-source="${esc(project.source)}">Erneut prüfen</button>
        <a class="ghost" href="#/angaben/${project.id}">Angaben</a>
      </div>
    </div>
    <p class="hint">Meldungen heißen „könnte betreffen“. Das ist kein Rechtsrat. ${legal.length ? `Mitgelesen: ${esc(legal.slice(0, 6).join(", "))}.` : ""}</p>
    <div class="layout">
      <div>
        ${hits.map((norm) => hitCard(project, norm)).join("") || `<article class="card"><h2>Kein Befund</h2><p>In den gelesenen Seiten nichts, das eine Norm eindeutig zu verfehlen scheint.</p></article>`}
        ${asks.map((norm) => askCard(norm)).join("")}
        ${open.length ? `<details><summary>${open.length} noch offen</summary>${open.map((norm) => `<article class="card quiet"><h2>${esc(norm.cite)}${norm.heading && norm.heading !== norm.cite ? ` – ${esc(norm.heading)}` : ""}</h2><p>${esc(norm.detail || norm.expected || "In den gelesenen Seiten nicht gesehen.")}</p></article>`).join("")}</details>` : ""}
        ${done.length ? `<details><summary>${done.length} erledigt</summary><ul class="plain">${done.map((norm) => `<li>${esc(norm.heading || norm.cite)}</li>`).join("")}</ul></details>` : ""}
      </div>
      <aside class="side">
        <h3>Fakten</h3>
        <ul>${activeFacts(project).slice(0, 8).map((fact) => `<li>${esc(fact.text)}${fact.where ? ` · ${esc(fact.where)}` : ""}</li>`).join("") || "<li>Keine.</li>"}</ul>
        <p><a href="#/angaben/${project.id}">Alle Angaben →</a></p>
        <h3>law.lock · ${project.linkedRepo ? esc(project.linkedRepo) : project.kind === "repo" ? "im Repo" : "bei uns gespeichert"}</h3>
        <div class="lock">${esc(lockPreview(project))}</div>
        <p><a href="/api/projects/${project.id}/lock">Herunterladen</a></p>
      </aside>
    </div>`;
}

function hitCard(project, norm) {
  const repo = project.linkedRepo || (project.kind === "repo" ? project.label : "");
  const note = norm.issue
    ? `Issue #${norm.issue}`
    : repo
      ? "Issue folgt, sobald die App schreiben darf."
      : `Issue gibt es mit einem Repo. <a href="#/angaben/${project.id}">Repo anhängen</a>`;
  return `
    <article class="card">
      <div class="card-head"><h2>${esc(norm.cite)} – ${esc(norm.heading)}</h2><span class="badge hot">könnte betreffen</span></div>
      <dl class="meta">
        <dt>Fundstelle</dt><dd>${esc(norm.where || "–")}</dd>
        <dt>Fassung ab</dt><dd>${esc(norm.ikra || "–")}</dd>
        <dt>Erwartet</dt><dd>${esc(norm.expected || "")}</dd>
        ${norm.url ? `<dt>Quelle</dt><dd><a href="${esc(norm.url)}" target="_blank" rel="noreferrer">Normtext auf RISmax ↗</a></dd>` : ""}
      </dl>
      ${norm.snippet ? `<pre class="mono">${esc(norm.snippet.replace(/\s+/g, " ").trim())}</pre>` : ""}
      <p>${note}</p>
      ${answerForm(norm)}
    </article>`;
}

function askCard(norm) {
  return `
    <article class="card">
      <div class="card-head"><h2>${esc(norm.heading)}</h2><span class="badge ask">nicht entscheidbar</span></div>
      <p>${esc(norm.detail || "")}</p>
      ${answerForm(norm)}
    </article>`;
}

function answerForm(norm) {
  if (!norm.choices?.length || !norm.topic) return "";
  return `
    <form data-feedback="${esc(norm.topic)}">
      <div class="choices">${norm.choices.map((choice) => `<button type="button" data-choice="${esc(choice.id)}" data-label="${esc(choice.label)}">${esc(choice.label)}</button>`).join("")}</div>
      <label class="field">Freitext</label>
      <textarea name="text" placeholder="z. B. steht im Footer, den der Scan nicht als eigene Seite gesehen hat"></textarea>
      <p><button class="primary" type="submit">Antwort speichern</button></p>
    </form>`;
}

function angaben(project) {
  const facts = project.facts.map((fact) => ({ ...fact, status: fact.status || "aktiv" }));
  const saved = project.answers ?? [];
  return `
    <p class="kicker">Angaben · ${esc(project.label)}</p>
    <div class="split">
      <h1>Was wir uns merken</h1>
      <div class="actions">
        <button class="ghost" id="rescan" data-source="${esc(project.source)}">Erneut prüfen</button>
        <button class="ghost" id="delete" data-id="${esc(project.id)}">Löschen</button>
      </div>
    </div>
    <p class="lede">Verworfene Fakten bleiben verworfen, auch beim nächsten Lauf. Antworten gelten, bis sich die Fassung ändert.</p>
    ${compare(project)}
    <article class="card">
      <h2>Quelle</h2>
      <form id="rename">
        <label class="field">Name</label>
        <div class="row">
          <input name="label" value="${esc(project.label)}" />
          <button class="primary" type="submit">Speichern</button>
        </div>
      </form>
      <p class="hint">${esc(project.source)} · ${project.pages.length} Seiten · zuletzt ${esc(project.checked.slice(0, 16).replace("T", " "))}</p>
      <p class="pages">${project.pages.map((page) => `<span>${esc(page)}</span>`).join("")}</p>
    </article>
    <article class="card">
      <h2>Fakten</h2>
      ${facts.map((fact) => `
        <div class="fact ${fact.status === "verworfen" ? "off" : ""}">
          <div><b>${esc(fact.text)}</b>${fact.where ? `<div class="hint">${esc(fact.where)}</div>` : ""}</div>
          <button class="ghost" data-fact="${esc(fact.id)}" data-action="${fact.status === "verworfen" ? "keep" : "drop"}">${fact.status === "verworfen" ? "Wiederherstellen" : "Verwerfen"}</button>
        </div>`).join("") || "<p>Noch keine.</p>"}
      <form id="add-fact">
        <label class="field">Fakt ergänzen</label>
        <div class="row">
          <input name="text" placeholder="z. B. verkauft auch an Unternehmer" />
          <button class="primary" type="submit">Hinzufügen</button>
        </div>
      </form>
    </article>
    <article class="card">
      <h2>Antworten</h2>
      <ul class="plain">${saved.map((answer) => `<li><b>${esc(answer.label)}</b> · ${esc(answer.topic)}${answer.text ? ` – ${esc(answer.text)}` : ""}${answer.expired ? " · verfallen" : ` · gilt für ${esc(answer.validFor)}`}</li>`).join("") || "<li>Noch keine. Antworten stehen an den Karten im Bericht.</li>"}</ul>
    </article>
    <article class="card">
      <h2>Repo für Issues</h2>
      <p>Die Website bleibt die Quelle. Das Repo bekommt später das Issue und law.lock.</p>
      <form id="repo">
        <div class="row">
          <input name="repo" placeholder="owner/repo" value="${esc(project.linkedRepo || "")}" />
          <button class="primary" type="submit">Anhängen</button>
        </div>
      </form>
      <p><button class="ghost" id="delta-toggle" data-off="${project.deltaOff ? "1" : ""}">${project.deltaOff ? "Delta wieder einschalten" : "Delta ausschalten"}</button></p>
    </article>`;
}

function compare(project) {
  const provider = project.snapshot?.provider;
  const controller = project.snapshot?.controller;
  if (!provider && !controller) return "";
  const mismatch = project.facts.some((fact) => fact.id === "anbieter-abweichung" && fact.status !== "verworfen");
  return `
    <article class="card">
      <h2>Anbieter und Datenschutzerklärung</h2>
      <dl class="meta">
        <dt>Impressum</dt><dd>${esc(provider || "nicht erkannt")}</dd>
        <dt>Verantwortlicher</dt><dd>${esc(controller || "nicht erkannt")}</dd>
      </dl>
      <p>${mismatch ? "Die beiden Namen weichen ab." : "Die Namen widersprechen sich in den gelesenen Seiten nicht."}</p>
    </article>`;
}

function delta(project) {
  const rows = project.lastDelta ?? [];
  const hits = rows.filter((row) => row.verdict === "koennte_betreffen").length;
  return `
    <div class="split">
      <div>
        <p class="kicker">Delta · RISmax /changes · Bundesnormen</p>
        <h1>${rows.length} Änderungen, ${hits} könnte betreffen</h1>
        <p class="hint">since=${esc(project.deltaSince || project.checked.slice(0, 10))} · ${project.deltaOff ? "aus" : "täglich"}${project.deltaNote ? ` · ${esc(project.deltaNote)}` : ""}</p>
      </div>
      <button class="ghost" id="delta-run" data-id="${project.id}">Jetzt laufen lassen</button>
    </div>
    <div class="filters" data-filter>
      ${["alle", "koennte_betreffen", "nachfrage", "nicht_relevant"].map((key, index) => `<button data-filter="${key}" class="${index === 0 ? "on" : ""}">${filterLabel(key, rows)}</button>`).join("")}
    </div>
    <table class="stack">
      <thead><tr><th>Stelle</th><th>Art</th><th>ikra</th><th>durch</th><th>Agent</th></tr></thead>
      <tbody>
        ${rows.map((row) => `<tr data-verdict="${row.verdict}">
          <td data-label="Stelle">${esc(row.cite)}<div class="hint">${esc(row.note)}</div></td>
          <td data-label="Art"><span class="badge ${esc(row.kind)}">${esc(row.kind)}</span></td>
          <td data-label="ikra">${esc(row.ikra)}</td>
          <td data-label="durch">${esc(row.by)}</td>
          <td data-label="Agent">${verdictText(row.verdict)}</td>
        </tr>`).join("") || `<tr><td colspan="5">Noch kein Lauf.</td></tr>`}
      </tbody>
    </table>
    <p><button class="ghost" id="replay-run" data-id="${project.id}">BGBl. I Nr. 59/2026 nachspielen</button></p>
    <p class="hint">${esc(project.replayNote || "Ein Replay legt keine neuen Issues oder PRs an. Es zeigt dieselbe Prüfung an dieser Änderung.")}</p>`;
}

function projects() {
  return `
    <div class="split"><h1>Projekte</h1><a class="primary" href="#/">Neues Projekt</a></div>
    <table class="stack">
      <thead><tr><th>Projekt</th><th>Eingang</th><th>Offen</th><th>Zuletzt</th><th>Delta</th></tr></thead>
      <tbody>${state.projects.map((project) => `<tr>
        <td data-label="Projekt"><a href="#/report/${project.id}">${esc(project.label)}</a></td>
        <td data-label="Eingang">${project.kind === "repo" ? "Repo" : "Website"}</td>
        <td data-label="Offen"><a href="#/report/${project.id}">${stand(project)}</a></td>
        <td data-label="Zuletzt">${esc(project.checked.slice(0, 10))}</td>
        <td data-label="Delta">${project.deltaOff ? "aus" : "täglich"}</td>
      </tr>`).join("") || `<tr><td colspan="5">Noch keine Projekte.</td></tr>`}</tbody>
    </table>`;
}

function empty(text) {
  return `<h1>${esc(text)}</h1><p><a href="#/">Projekt prüfen</a></p>`;
}

function activeFacts(project) {
  return (project.facts ?? []).filter((fact) => fact.status !== "verworfen");
}

function stand(project) {
  const hits = project.norms.filter((norm) => norm.verdict === "koennte_betreffen").length;
  const asks = project.norms.filter((norm) => norm.verdict === "nachfrage").length;
  return `${hits} Befund · ${asks} Nachfrage`;
}

function verdictText(verdict) {
  return { koennte_betreffen: "könnte betreffen", nachfrage: "Nachfrage gestellt", nicht_relevant: "nicht relevant", offen: "offen", ok: "erledigt" }[verdict] || verdict;
}

function filterLabel(key, rows) {
  if (key === "alle") return `Alle · ${rows.length}`;
  const count = rows.filter((row) => row.verdict === key).length;
  return `${verdictText(key)} · ${count}`;
}

function lockPreview(project) {
  return activeFacts(project).slice(0, 6).map((fact) => `- ${fact.text}`).join("\n");
}

function bind(root) {
  root.querySelectorAll("[data-go]").forEach((node) => node.addEventListener("click", () => { location.hash = node.dataset.go; }));
  root.querySelector("#sample")?.addEventListener("click", () => {
    root.querySelector("input[name=target]").value = `${location.origin}/fixture/shop`;
  });
  root.querySelector("#scan")?.addEventListener("submit", (event) => submitScan(event));
  root.querySelectorAll("[data-scan]").forEach((node) => node.addEventListener("click", () => scan(node.dataset.scan)));
  root.querySelectorAll("[data-choice]").forEach((node) => node.addEventListener("click", () => {
    node.parentElement.querySelectorAll("button").forEach((button) => button.classList.remove("on"));
    node.classList.add("on");
  }));
  root.querySelectorAll("form[data-feedback]").forEach((form) => form.addEventListener("submit", (event) => submitFeedback(event, form)));
  root.querySelector("#delta-run")?.addEventListener("click", () => postAndGo("/api/delta", root.querySelector("#delta-run").dataset.id, "delta"));
  root.querySelector("#replay-run")?.addEventListener("click", () => postAndGo("/api/replay", root.querySelector("#replay-run").dataset.id, "report"));
  root.querySelector("#rescan")?.addEventListener("click", (event) => scan(event.currentTarget.dataset.source));
  root.querySelector("#delete")?.addEventListener("click", () => removeProject(root.querySelector("#delete").dataset.id));
  root.querySelectorAll("[data-fact]").forEach((node) => node.addEventListener("click", () => changeFact(node.dataset.fact, node.dataset.action)));
  root.querySelector("#add-fact")?.addEventListener("submit", (event) => addFact(event));
  root.querySelector("#rename")?.addEventListener("submit", (event) => rename(event));
  root.querySelector("#repo")?.addEventListener("submit", (event) => saveRepo(event));
  root.querySelector("#delta-toggle")?.addEventListener("click", (event) => toggleDelta(event.currentTarget.dataset.off !== "1"));
  root.querySelectorAll("[data-filter] button").forEach((button) => button.addEventListener("click", () => {
    root.querySelectorAll("[data-filter] button").forEach((item) => item.classList.remove("on"));
    button.classList.add("on");
    const key = button.dataset.filter;
    root.querySelectorAll("tbody tr").forEach((row) => {
      row.hidden = key !== "alle" && row.dataset.verdict !== key;
    });
  }));
}

async function submitScan(event) {
  event.preventDefault();
  const button = event.target.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Unterseiten werden gelesen …";
  await scan(String(new FormData(event.target).get("target")));
  button.disabled = false;
  button.textContent = "Prüfen →";
}

async function scan(target) {
  const error = document.querySelector("#error");
  try {
    const project = await api("/api/scan", { target });
    select(project.id);
    state.projects = [project, ...state.projects.filter((item) => item.id !== project.id)];
    location.hash = `#/report/${project.id}`;
    if (location.hash === `#/report/${project.id}`) render();
  } catch (failure) {
    if (error) error.textContent = failure.message;
    else alert(failure.message);
  }
}

async function submitFeedback(event, form) {
  event.preventDefault();
  const chosen = form.querySelector("button.on");
  if (!chosen) return;
  const project = await api("/api/feedback", {
    projectId: state.current,
    topic: form.dataset.feedback,
    choice: chosen.dataset.choice,
    label: chosen.dataset.label,
    text: new FormData(form).get("text") ?? "",
  });
  replace(project);
  render();
}

async function changeFact(id, action) {
  const project = await api("/api/facts", { projectId: state.current, id, action });
  replace(project);
  render();
}

async function addFact(event) {
  event.preventDefault();
  const text = String(new FormData(event.target).get("text") ?? "");
  const project = await api("/api/facts", { projectId: state.current, action: "add", text });
  replace(project);
  render();
}

async function rename(event) {
  event.preventDefault();
  const project = await api("/api/project/rename", { projectId: state.current, label: String(new FormData(event.target).get("label") ?? "") });
  replace(project);
  render();
}

async function saveRepo(event) {
  event.preventDefault();
  const project = await api("/api/project/repo", { projectId: state.current, repo: String(new FormData(event.target).get("repo") ?? "") });
  replace(project);
  render();
}

async function toggleDelta(off) {
  const project = await api("/api/project/delta", { projectId: state.current, off });
  replace(project);
  render();
}

async function removeProject(id) {
  if (!confirm("Dieses Projekt und seine Angaben löschen?")) return;
  await api("/api/project/delete", { projectId: id });
  state.projects = state.projects.filter((item) => item.id !== id);
  state.current = state.projects[0]?.id ?? "";
  location.hash = "#/projects";
  render();
}

async function postAndGo(path, id, view) {
  const project = await api(path, { projectId: id });
  replace(project);
  const next = `#/${view}/${project.id}`;
  if (location.hash === next) render();
  else location.hash = next;
}

function replace(project) {
  select(project.id);
  state.projects = state.projects.map((item) => item.id === project.id ? project : item);
}

function select(id) {
  state.current = id;
  sessionStorage.setItem("lawlock-project", id);
}

async function api(path, body) {
  const response = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Anfrage fehlgeschlagen");
  return payload;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

boot();
