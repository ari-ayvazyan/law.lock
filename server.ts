import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { connectedInstallation, linkRepo, lockText, publishIssues, remove, removeFeedback, renameProject, runAnswer, runDelta, runRejudge, runReplay, runScan, saveFeedback, setDelta, setFact } from "./bot/lib/check.js";
import { installUrl, listRepos, installationToken } from "./bot/lib/github.js";
import { getProject, listProjects, saveGithubInstall } from "./bot/lib/store.js";

const port = Number(process.env.PORT ?? 4173);
const web = path.join(process.cwd(), "web");
// Die Landingpage liegt in web/site und läuft unter "/". Das Dashboard läuft unter "/app/".
const site = path.join(web, "site");
const appFiles = new Set(["app.js", "styles.css"]);

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    if (request.method === "GET" && url.pathname === "/healthz") {
      response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      response.end("ok");
      return;
    }
    if (request.method === "GET" && url.pathname === "/api/projects") {
      return json(response, await listProjects());
    }
    if (request.method === "GET" && url.pathname === "/api/github") {
      const install = await connectedInstallation();
      let repos: { name: string; branch: string; tests: boolean; language: string }[] = [];
      if (install.configured && install.installationId) {
        const token = await installationToken(install.installationId);
        repos = await listRepos(token);
      }
      return json(response, { ...install, installUrl: installUrl(), repos });
    }
    if (request.method === "GET" && url.pathname === "/github/setup") {
      const installationId = Number(url.searchParams.get("installation_id"));
      if (installationId) await saveGithubInstall(installationId);
      response.writeHead(302, { location: "/app/#/repos" });
      response.end();
      return;
    }
    const lock = url.pathname.match(/^\/api\/projects\/([^/]+)\/lock$/);
    if (request.method === "GET" && lock?.[1]) {
      const project = await getProject(decodeURIComponent(lock[1]));
      if (!project) return json(response, { error: "Projekt nicht gefunden" }, 404);
      response.writeHead(200, {
        "content-type": "text/yaml; charset=utf-8",
        "content-disposition": 'attachment; filename="law.lock"',
      });
      response.end(lockText(project));
      return;
    }
    const one = url.pathname.match(/^\/api\/projects\/([^/]+)$/);
    if (request.method === "GET" && one?.[1]) {
      const project = await getProject(decodeURIComponent(one[1]));
      if (!project) return json(response, { error: "Projekt nicht gefunden" }, 404);
      return json(response, project);
    }
    if (request.method === "POST" && url.pathname === "/api/scan") {
      const body = await readBody(request);
      const target = String(body.target ?? "");
      if (!String(request.headers.accept ?? "").includes("application/x-ndjson")) {
        return json(response, await publishIssues(await runScan(target)));
      }
      // Eine Zeile JSON je Ereignis: {type:"step",step} beliebig oft, am Ende {type:"done",project} oder {type:"error",error}.
      response.writeHead(200, {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store",
        "x-accel-buffering": "no",
      });
      const send = (event: unknown) => response.write(`${JSON.stringify(event)}\n`);
      try {
        const project = await publishIssues(await runScan(target, (step) => send({ type: "step", step })));
        send({ type: "done", project });
      } catch (error) {
        send({ type: "error", error: error instanceof Error ? error.message : "Fehler" });
      }
      response.end();
      return;
    }
    if (request.method === "POST" && url.pathname === "/api/feedback") {
      const body = await readBody(request);
      const project = await saveFeedback({
        projectId: String(body.projectId ?? ""),
        topic: String(body.topic ?? ""),
        choice: String(body.choice ?? ""),
        label: String(body.label ?? ""),
        text: String(body.text ?? ""),
      });
      // Die Antwort ist gespeichert. Der Agent urteilt danach über dieses Thema neu.
      return json(response, await publishIssues(await runAnswer(project.id, String(body.topic ?? ""))));
    }
    if (request.method === "POST" && url.pathname === "/api/feedback/remove") {
      const body = await readBody(request);
      const project = await removeFeedback(String(body.projectId ?? ""), String(body.topic ?? ""));
      return json(response, await runAnswer(project.id, String(body.topic ?? "")));
    }
    if (request.method === "POST" && url.pathname === "/api/delta") {
      const body = await readBody(request);
      return json(response, await publishIssues(await runDelta(String(body.projectId ?? ""))));
    }
    if (request.method === "POST" && url.pathname === "/api/replay") {
      const body = await readBody(request);
      return json(response, await runReplay(String(body.projectId ?? "")));
    }
    if (request.method === "POST" && url.pathname === "/api/facts") {
      const body = await readBody(request);
      const action = body.action === "add" || body.action === "keep" ? body.action : "drop";
      const project = await setFact({
        projectId: String(body.projectId ?? ""),
        action,
        id: body.id ? String(body.id) : undefined,
        text: body.text ? String(body.text) : undefined,
      });
      // Geänderte Fakten: der Agent bewertet aus den gespeicherten Seiten neu, ohne neu zu lesen.
      return json(response, await publishIssues(await runRejudge(project.id)));
    }
    if (request.method === "POST" && url.pathname === "/api/project/rename") {
      const body = await readBody(request);
      return json(response, await renameProject(String(body.projectId ?? ""), String(body.label ?? "")));
    }
    if (request.method === "POST" && url.pathname === "/api/project/repo") {
      const body = await readBody(request);
      return json(response, await linkRepo(String(body.projectId ?? ""), String(body.repo ?? "")));
    }
    if (request.method === "POST" && url.pathname === "/api/project/delta") {
      const body = await readBody(request);
      return json(response, await setDelta(String(body.projectId ?? ""), Boolean(body.off)));
    }
    if (request.method === "POST" && url.pathname === "/api/project/delete") {
      const body = await readBody(request);
      await remove(String(body.projectId ?? ""));
      return json(response, { deleted: true });
    }
    if (url.pathname.startsWith("/fixture/")) return fixture(url.pathname, response);
    if (url.pathname === "/app") {
      response.writeHead(301, { location: "/app/" });
      response.end();
      return;
    }
    if (url.pathname === "/app/") return file(path.join(web, "index.html"), request, response);
    const relative = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (appFiles.has(relative)) return file(path.join(web, relative), request, response);
    const full = path.join(site, relative);
    if (!full.startsWith(site + path.sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    return file(full, request, response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fehler";
    json(response, { error: message }, 400);
  }
});

server.listen(port, () => {
  console.log(`law.lock http://127.0.0.1:${port}`);
});

async function file(full: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
  let body: Buffer;
  try {
    body = await readFile(full);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("nicht gefunden");
    return;
  }
  const headers = { "content-type": typeOf(full), "cache-control": "no-cache", "accept-ranges": "bytes" };
  // Byte-Bereiche, damit der Film im Browser springen kann.
  const range = String(request.headers.range ?? "").match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const size = body.length;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      response.writeHead(416, { "content-range": `bytes */${size}` });
      response.end();
      return;
    }
    response.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    response.end(body.subarray(start, end + 1));
    return;
  }
  response.writeHead(200, { ...headers, "content-length": body.length });
  response.end(body);
}

function fixture(pathname: string, response: ServerResponse): void {
  const pages: Record<string, string> = {
    "/fixture/shop": page("Weinshop", `
      <a href="/fixture/shop/weine">Weine</a>
      <a href="/fixture/shop/impressum">Impressum</a>
      <a href="/fixture/shop/datenschutz">Datenschutz</a>
      <a href="/fixture/shop/agb">AGB</a>
      <a href="/fixture/shop/kontakt">Kontakt</a>
      <button type="button">Menü</button>`),
    "/fixture/shop/weine": page("Weine", `
      <a href="/fixture/shop/weine/veltliner">Grüner Veltliner</a>
      <a href="/fixture/shop/kasse">Kasse</a>
      <p>In den Warenkorb</p>`),
    "/fixture/shop/weine/veltliner": page("Grüner Veltliner", `
      <p>Grüner Veltliner, 0,75 l, 14 €. Wein aus der Wachau.</p>`),
    "/fixture/shop/kasse": page("Kasse", `
      <p>Bestellung abschließen. Summe 14 €.</p>
      <button type="submit">Weiter</button>`),
    "/fixture/shop/impressum": page("Impressum", `<p>Anbieter: Weinshop Beispiel GmbH, Österreich.</p>`),
    "/fixture/shop/datenschutz": page("Datenschutz", `
      <p>Verantwortlicher: Andere Stelle GmbH. Wir setzen Cookies ein.</p>`),
    "/fixture/shop/agb": page("AGB", `<p>Es gelten diese AGB zwischen Kunde und Anbieter.</p>`),
    "/fixture/shop/kontakt": page("Kontakt", `
      <form><label>E-Mail</label><input type="email" name="email"><button>Senden</button></form>`),
  };
  const html = pages[pathname];
  if (!html) {
    response.writeHead(404);
    response.end("nicht gefunden");
    return;
  }
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(html);
}

function page(title: string, body: string): string {
  return `<!doctype html><title>${title}</title><body>${body}</body>`;
}

function typeOf(file: string): string {
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  const types: Record<string, string> = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".mp4": "video/mp4",
    ".vtt": "text/vtt; charset=utf-8",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".txt": "text/plain; charset=utf-8",
  };
  return types[path.extname(file)] ?? "text/html; charset=utf-8";
}

function json(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
}
