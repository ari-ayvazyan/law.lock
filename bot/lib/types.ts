export type Kind = "website" | "repo";

export type Verdict = "koennte_betreffen" | "nachfrage" | "nicht_relevant" | "offen" | "ok";

export type Fact = {
  id: string;
  text: string;
  where?: string;
  status: "aktiv" | "verworfen";
  origin: "scan" | "nutzer";
};

export type CatalogEntry = {
  id: string;
  cite: string;
  heading: string;
  ikra: string;
  url: string;
};

export type Snapshot = {
  provider?: string;
  controller?: string;
  button?: { text: string; where: string; snippet?: string };
};

export type Choice = {
  id: string;
  label: string;
};

export type Finding = {
  cite: string;
  id: string;
  ikra: string;
  url: string;
  heading: string;
  verdict: Verdict;
  where?: string;
  expected?: string;
  detail?: string;
  choices?: Choice[];
  topic?: string;
  issue?: number;
  pr?: number;
  snippet?: string;
  prescribesWording?: boolean;
  // Belege, die report_finding gegen RISmax und die gelesenen Seiten geprüft hat.
  normId?: string;
  normQuote?: string;
  pageQuote?: string;
};

// Ein Lauf des Agenten an einem Projekt. Ein Scan ersetzt die Befunde, Delta und Replay ergänzen sie.
export type Run = {
  id: string;
  kind: "scan" | "answer" | "delta" | "replay";
  started: string;
  finished?: string;
  sessionId?: string;
  summary?: string;
  reported: string[];
};

export type PageText = {
  path: string;
  text: string;
};

export type Answer = {
  topic: string;
  choice: string;
  label: string;
  text: string;
  validFor: string;
  ikra?: string;
  expired?: boolean;
};

export type Step = {
  title: string;
  detail: string;
  state: "done" | "active" | "wait";
};

export type DeltaRow = {
  cite: string;
  id: string;
  heading: string;
  ikra: string;
  by: string;
  kind: "added" | "changed" | "removed";
  url: string;
  prevId?: string;
  inForce: boolean;
  verdict: Verdict;
  note: string;
};

export type Project = {
  id: string;
  source: string;
  label: string;
  kind: Kind;
  branch?: string;
  checked: string;
  facts: Fact[];
  norms: Finding[];
  answers: Answer[];
  pending: string[];
  pages: string[];
  loadedNorms: string[];
  catalog?: CatalogEntry[];
  snapshot?: Snapshot;
  linkedRepo?: string;
  deltaOff?: boolean;
  steps: Step[];
  tests?: string;
  installationId?: number;
  account?: string;
  deltaSince?: string;
  lastDelta: DeltaRow[];
  deltaNote?: string;
  replayNote?: string;
  run?: Run;
  // Befunde vor dem laufenden Scan. Issue- und PR-Nummern gehen von hier auf neue Befunde über.
  previousNorms?: Finding[];
};

export type NormDoc = {
  id: string;
  cite: string;
  heading: string;
  ikra: string;
  url: string;
  text: string;
  inForce: boolean;
  by?: string;
  prevId?: string;
};

export type Evidence = {
  kind: Kind;
  source: string;
  label: string;
  pages: string[];
  text: string;
  buttons: { text: string; where: string; snippet?: string }[];
  facts: Fact[];
  isShop: boolean;
  collectsEmail: boolean;
  hasPrivacy: boolean;
  hasImpressum: boolean;
  hasTerms: boolean;
  hasWithdrawal: boolean;
  privacyOmitsEmail: boolean;
  providerMismatch: boolean;
  provider?: string;
  controller?: string;
  branch?: string;
  tests?: string;
  files?: { path: string; text: string }[];
  // Lesbarer Text je Seite oder Datei. Der Agent liest ihn über read_page und search_pages.
  documents?: PageText[];
};

export type ChangeRow = {
  id: string;
  cite: string;
  heading: string;
  ikra: string;
  akra?: string | null;
  in_force?: boolean;
  by?: string;
  kind?: string;
  url?: string;
  prev?: { id?: string } | null;
};
