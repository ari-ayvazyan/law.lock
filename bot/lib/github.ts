import { createSign } from "node:crypto";

export type RepoInfo = {
  name: string;
  branch: string;
  tests: boolean;
  language: string;
};

const api = "https://api.github.com";

export function githubConfigured(): boolean {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY);
}

export function installUrl(): string | null {
  const slug = process.env.GITHUB_APP_SLUG;
  if (!slug) return null;
  return `https://github.com/apps/${slug}/installations/new`;
}

export async function installationToken(installationId: number): Promise<string> {
  const appId = required("GITHUB_APP_ID");
  const key = required("GITHUB_APP_PRIVATE_KEY").replace(/\\n/g, "\n");
  const response = await fetch(`${api}/app/installations/${installationId}/access_tokens`, {
    method: "POST",
    headers: githubHeaders(`Bearer ${appJwt(appId, key)}`),
  });
  const body = (await response.json()) as { token?: string; message?: string };
  if (!response.ok || !body.token) throw new Error(body.message ?? "Installationstoken fehlgeschlagen");
  return body.token;
}

export async function listRepos(token: string): Promise<RepoInfo[]> {
  const response = await fetch(`${api}/installation/repositories?per_page=100`, {
    headers: githubHeaders(`Bearer ${token}`),
  });
  const body = (await response.json()) as {
    repositories?: { full_name: string; default_branch: string; language: string | null }[];
    message?: string;
  };
  if (!response.ok) throw new Error(body.message ?? "Repos nicht lesbar");
  const repos: RepoInfo[] = [];
  for (const repo of body.repositories ?? []) {
    const [owner, name] = repo.full_name.split("/");
    const tests = owner && name ? await hasTests(token, owner, name) : false;
    repos.push({
      name: repo.full_name,
      branch: repo.default_branch,
      tests,
      language: repo.language ?? "",
    });
  }
  return repos;
}

export async function readRepoFiles(token: string, repo: string): Promise<{ branch: string; files: { path: string; text: string }[] }> {
  const [owner, name] = splitRepo(repo);
  const meta = await fetch(`${api}/repos/${owner}/${name}`, { headers: githubHeaders(`Bearer ${token}`) });
  const repoBody = (await meta.json()) as { default_branch?: string; message?: string };
  if (!meta.ok || !repoBody.default_branch) throw new Error(repoBody.message ?? "Repo nicht lesbar");
  const treeResponse = await fetch(`${api}/repos/${owner}/${name}/git/trees/${repoBody.default_branch}?recursive=1`, {
    headers: githubHeaders(`Bearer ${token}`),
  });
  const tree = (await treeResponse.json()) as { tree?: { path: string; type: string }[]; message?: string };
  if (!treeResponse.ok) throw new Error(tree.message ?? "Baum nicht lesbar");
  const interesting = /checkout|kasse|cart|button|shop|product|impressum|kontakt|page\.(tsx|jsx|vue|html)$/i;
  const picked = (tree.tree ?? []).filter((item) => item.type === "blob" && interesting.test(item.path)).slice(0, 12);
  const files: { path: string; text: string }[] = [];
  for (const item of picked) {
    const file = await fetch(`${api}/repos/${owner}/${name}/contents/${item.path}`, { headers: githubHeaders(`Bearer ${token}`) });
    const body = (await file.json()) as { content?: string };
    if (!body.content) continue;
    files.push({ path: item.path, text: Buffer.from(body.content, "base64").toString("utf8").slice(0, 20000) });
  }
  return { branch: repoBody.default_branch, files };
}

export async function createIssue(input: {
  token: string;
  repo: string;
  title: string;
  body: string;
}): Promise<number> {
  const [owner, name] = splitRepo(input.repo);
  await ensureLabel(input.token, owner, name);
  const existing = await findOpenIssue(input.token, input.repo, input.title);
  if (existing) return existing;
  const response = await fetch(`${api}/repos/${owner}/${name}/issues`, {
    method: "POST",
    headers: githubHeaders(`Bearer ${input.token}`),
    body: JSON.stringify({ title: input.title, body: input.body, labels: ["law.lock"] }),
  });
  const created = (await response.json()) as { number?: number; message?: string };
  if (!response.ok || !created.number) throw new Error(created.message ?? "Issue nicht angelegt");
  return created.number;
}

function appJwt(appId: string, key: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }));
  const data = `${header}.${payload}`;
  const sign = createSign("RSA-SHA256");
  sign.update(data);
  return `${data}.${sign.sign(key).toString("base64url")}`;
}

async function hasTests(token: string, owner: string, name: string): Promise<boolean> {
  const response = await fetch(`${api}/repos/${owner}/${name}/contents/package.json`, {
    headers: githubHeaders(`Bearer ${token}`),
  });
  if (!response.ok) return false;
  const body = (await response.json()) as { content?: string };
  if (!body.content) return false;
  const pkg = JSON.parse(Buffer.from(body.content, "base64").toString("utf8")) as {
    scripts?: { test?: string };
  };
  return Boolean(pkg.scripts?.test && pkg.scripts.test !== 'echo "Error: no test specified" && exit 1');
}

async function ensureLabel(token: string, owner: string, name: string): Promise<void> {
  await fetch(`${api}/repos/${owner}/${name}/labels`, {
    method: "POST",
    headers: githubHeaders(`Bearer ${token}`),
    body: JSON.stringify({ name: "law.lock", color: "8C3030" }),
  });
}

async function findOpenIssue(token: string, repo: string, title: string): Promise<number | undefined> {
  const query = new URLSearchParams({
    q: `repo:${repo} is:issue is:open label:"law.lock" in:title ${title}`,
  });
  const response = await fetch(`${api}/search/issues?${query}`, {
    headers: githubHeaders(`Bearer ${token}`),
  });
  if (!response.ok) return undefined;
  const body = (await response.json()) as { items?: { number: number; title: string }[] };
  return body.items?.find((item) => item.title === title)?.number;
}

function splitRepo(repo: string): [string, string] {
  const [owner, name] = repo.split("/");
  if (!owner || !name) throw new Error("Repo muss owner/name sein");
  return [owner, name];
}

function githubHeaders(authorization: string): HeadersInit {
  return {
    authorization,
    accept: "application/vnd.github+json",
    "user-agent": "law.lock",
    "x-github-api-version": "2022-11-28",
  };
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} fehlt`);
  return value;
}

function base64url(value: string): string {
  return Buffer.from(value).toString("base64url");
}
