import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { normalizeFact } from "./read-target.js";
import type { Project } from "./types.js";

const file = path.join(process.cwd(), "data", "projects.json");

type Db = {
  projects: Project[];
  github?: { installationId?: number; account?: string };
};

async function readDb(): Promise<Db> {
  try {
    const raw = await readFile(file, "utf8");
    return JSON.parse(raw) as Db;
  } catch {
    return { projects: [] };
  }
}

async function writeDb(db: Db): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(db, null, 2));
}

export async function listProjects(): Promise<Project[]> {
  const db = await readDb();
  let dirty = false;
  for (const project of db.projects) {
    const facts = project.facts.map((fact) => normalizeFact(fact));
    if (facts.some((fact, index) => fact.id !== project.facts[index]?.id || fact.status !== project.facts[index]?.status)) {
      project.facts = facts;
      dirty = true;
    }
  }
  if (dirty) await writeDb(db);
  return db.projects;
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await readDb();
  return db.projects.find((project) => project.id === id);
}

export async function saveProject(project: Project): Promise<Project> {
  const db = await readDb();
  const index = db.projects.findIndex((item) => item.id === project.id);
  if (index >= 0) db.projects[index] = project;
  else db.projects.unshift(project);
  await writeDb(db);
  return project;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await readDb();
  db.projects = db.projects.filter((project) => project.id !== id);
  await writeDb(db);
}

export async function githubInstall(): Promise<Db["github"]> {
  const db = await readDb();
  return db.github;
}

export async function saveGithubInstall(installationId: number, account?: string): Promise<void> {
  const db = await readDb();
  db.github = { installationId, account };
  await writeDb(db);
}
