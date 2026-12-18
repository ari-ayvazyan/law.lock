import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { normalizeFact } from "./read-target.js";
import type { PageText, Project } from "./types.js";

// LAWLOCK_DATA zeigt Webserver und Agent auf denselben Ordner. Ohne Angabe: data/ im Arbeitsverzeichnis.
const dir = process.env.LAWLOCK_DATA ?? path.join(process.cwd(), "data");
const file = path.join(dir, "projects.json");
const lockDir = path.join(dir, "projects.lock");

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
  await mkdir(dir, { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(db, null, 2));
  await rename(temp, file);
}

// Webserver und Agent schreiben dieselbe Datei. Jede Änderung läuft unter einer Sperre:
// lesen, ändern, schreiben. Eine Sperre älter als 30 Sekunden gilt als liegen geblieben.
async function locked<T>(change: (db: Db) => Promise<T> | T): Promise<T> {
  await mkdir(dir, { recursive: true });
  for (let attempt = 0; ; attempt += 1) {
    try {
      await mkdir(lockDir);
      break;
    } catch {
      const info = await stat(lockDir).catch(() => null);
      if (info && Date.now() - info.mtimeMs > 30000) await rm(lockDir, { recursive: true, force: true });
      if (attempt > 200) throw new Error("Speicher ist gesperrt");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  try {
    const db = await readDb();
    const result = await change(db);
    await writeDb(db);
    return result;
  } finally {
    await rm(lockDir, { recursive: true, force: true });
  }
}

export async function listProjects(): Promise<Project[]> {
  const db = await readDb();
  const stale = db.projects.some((project) => project.facts.some((fact, index) => {
    const normal = normalizeFact(fact);
    return normal.id !== project.facts[index]?.id || normal.status !== project.facts[index]?.status;
  }));
  if (!stale) return db.projects;
  return locked((fresh) => {
    for (const project of fresh.projects) project.facts = project.facts.map((fact) => normalizeFact(fact));
    return fresh.projects;
  });
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await readDb();
  return db.projects.find((project) => project.id === id);
}

export async function saveProject(project: Project): Promise<Project> {
  return locked((db) => {
    const index = db.projects.findIndex((item) => item.id === project.id);
    if (index >= 0) db.projects[index] = project;
    else db.projects.unshift(project);
    return project;
  });
}

// Liest das Projekt frisch unter der Sperre und ändert es. Für Werkzeuge, die während eines Laufs schreiben.
export async function updateProject(id: string, change: (project: Project) => void): Promise<Project> {
  return locked((db) => {
    const project = db.projects.find((item) => item.id === id);
    if (!project) throw new Error("Projekt nicht gefunden");
    change(project);
    return project;
  });
}

export async function deleteProject(id: string): Promise<void> {
  await locked((db) => {
    db.projects = db.projects.filter((project) => project.id !== id);
  });
  await rm(pagesFile(id), { force: true });
}

export async function githubInstall(): Promise<Db["github"]> {
  const db = await readDb();
  return db.github;
}

export async function saveGithubInstall(installationId: number, account?: string): Promise<void> {
  await locked((db) => {
    db.github = { installationId, account };
  });
}

// Seitentexte liegen getrennt von projects.json, damit die Projektliste klein bleibt.
function pagesFile(id: string): string {
  return path.join(dir, "pages", `${id.replace(/[^a-z0-9-]/gi, "_")}.json`);
}

export async function savePages(id: string, pages: PageText[]): Promise<void> {
  await mkdir(path.join(dir, "pages"), { recursive: true });
  const target = pagesFile(id);
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(pages));
  await rename(temp, target);
}

export async function getPages(id: string): Promise<PageText[]> {
  try {
    return JSON.parse(await readFile(pagesFile(id), "utf8")) as PageText[];
  } catch {
    return [];
  }
}
