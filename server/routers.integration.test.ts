import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import JSZip from "jszip";
import { MAX_LEGACY_BASE64_ZIP_BYTES } from "../shared/const";
import type { ProjectAnalysisResult } from "./analyzer/types";
import {
  analysisSnapshotOutputSchema,
  analysisRunsPageOutputSchema,
  fieldsPageOutputSchema,
  jobByIdOutputSchema,
  projectByIdOutputSchema,
  projectsListOutputSchema,
  reportArchivePayloadSchema,
  risksPageOutputSchema,
  symbolsPageOutputSchema,
} from "../shared/contracts";
import { parseAnalysisSnapshotStrict } from "./services/analysisHistory";
import { createAnalysisResultFixture } from "./services/projectWorkflow.test.helpers";

type Row = Record<string, unknown>;
type Store = Record<string, Row[]>;
type Condition =
  | { type: "eq"; column: string; value: unknown }
  | { type: "inArray"; column: string; values: unknown[] }
  | { type: "and"; conditions: Condition[] }
  | undefined;
type SortOrder = Array<{ type: "asc" | "desc"; column: string }> | undefined;

let fakeDb: ReturnType<typeof createFakeDb>;
let zipFiles: Array<{ path: string; fileName: string; content: string; language: string; size: number }> = [];
let analyzerResult: ProjectAnalysisResult | null = null;
let importWarnings: Array<{ code: string; message: string; filePath?: string }> = [];

vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual<typeof import("drizzle-orm")>("drizzle-orm");
  return {
    ...actual,
    eq: (column: { name: string }, value: unknown) => ({ type: "eq", column: column.name, value }),
    inArray: (column: { name: string }, values: unknown[]) => ({ type: "inArray", column: column.name, values }),
    and: (...conditions: Condition[]) => ({ type: "and", conditions: conditions.filter(Boolean) as Condition[] }),
    asc: (column: { name: string }) => ({ type: "asc", column: column.name }),
    desc: (column: { name: string }) => ({ type: "desc", column: column.name }),
  };
});

vi.mock("./db", () => ({
  getDb: vi.fn(async () => fakeDb),
}));

vi.mock("./utils/zipHandler", () => ({
  SUPPORTED_SOURCE_EXTENSIONS: [".go", ".sql", ".pas"],
  extractFilesFromZip: vi.fn(async () => ({ files: zipFiles, warnings: importWarnings })),
  extractFilesFromZipBuffer: vi.fn(async () => ({ files: zipFiles, warnings: importWarnings })),
}));

vi.mock("./utils/gitHandler", () => ({
  validateSafeGitUrl: vi.fn(async () => ({
    gitUrl: "https://example.com/org/repo.git",
    host: "example.com",
    resolvedAddresses: [{ address: "93.184.216.34", family: 4 }],
    allowlist: null,
    production: false,
  })),
  cloneAndExtractFiles: vi.fn(async () => ({ files: zipFiles, warnings: importWarnings })),
  cleanupTempDir: vi.fn(async () => undefined),
}));

vi.mock("./analyzer/analyzer", () => ({
  Analyzer: class Analyzer {
    async analyzeProject() {
      return analyzerResult;
    }
  },
}));

function getTableName(table: object): string {
  const symbol = Object.getOwnPropertySymbols(table).find((entry) => String(entry) === "Symbol(drizzle:Name)");
  return symbol ? String((table as Record<symbol, unknown>)[symbol]) : "unknown";
}

function matches(condition: Condition, row: Row): boolean {
  if (!condition) return true;
  if (condition.type === "eq") return row[condition.column] === condition.value;
  if (condition.type === "inArray") return condition.values.includes(row[condition.column]);
  return condition.conditions.every((child) => matches(child, row));
}

function selectRows(store: Store, table: object, condition: Condition, sort: SortOrder, limit?: number, selection?: Row, offset = 0) {
  let rows = [...store[getTableName(table)]];
  rows = rows.filter((row) => matches(condition, row));

  if (sort && sort.length > 0) {
    rows.sort((left, right) => {
      for (const entry of sort) {
        const leftValue = left[entry.column];
        const rightValue = right[entry.column];
        if (leftValue === rightValue) continue;
        const leftComparable = leftValue instanceof Date ? leftValue.getTime() : leftValue;
        const rightComparable = rightValue instanceof Date ? rightValue.getTime() : rightValue;
        if (leftComparable === rightComparable) continue;
        const comparison = leftComparable! < rightComparable! ? -1 : 1;
        return entry.type === "desc" ? comparison * -1 : comparison;
      }
      return 0;
    });
  }

  if (offset > 0) {
    rows = rows.slice(offset);
  }
  if (typeof limit === "number") {
    rows = rows.slice(0, limit);
  }

  if (!selection) return rows;

  return rows.map((row) => {
    const mapped: Row = {};
    for (const [key, column] of Object.entries(selection)) {
      mapped[key] = row[(column as { name: string }).name];
    }
    return mapped;
  });
}

function createFakeDb(initialStore?: Partial<Store>) {
  const store: Store = {
    users: [],
    projects: [],
    projectJobs: [],
    files: [],
    symbols: [],
    dependencies: [],
    fields: [],
    fieldDependencies: [],
    risks: [],
    rules: [],
    analysisResults: [],
    analysisBaselines: [],
    ...initialStore,
  };

  const idCounters = new Map<string, number>(
    Object.entries(store).map(([key, rows]) => [key, rows.reduce((max, row) => Math.max(max, Number(row.id ?? 0)), 0)])
  );

  class SelectQuery {
    private condition: Condition;
    private limitCount?: number;
    private sort?: SortOrder;
    private offsetCount = 0;

    constructor(private readonly selection?: Row, private readonly table?: object) {}

    from(table: object) {
      return new SelectQuery(this.selection, table);
    }

    where(condition: Condition) {
      this.condition = condition;
      return this;
    }

    orderBy(...sorts: Array<{ type: "asc" | "desc"; column: string } | undefined>) {
      this.sort = sorts.filter(Boolean) as SortOrder;
      return this;
    }

    limit(count: number) {
      this.limitCount = count;
      return this;
    }

    offset(count: number) {
      this.offsetCount = count;
      return this;
    }

    then<TResult1 = Row[], TResult2 = never>(
      onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) {
      const value = selectRows(store, this.table as object, this.condition, this.sort, this.limitCount, this.selection, this.offsetCount);
      return Promise.resolve(value).then(onfulfilled, onrejected);
    }
  }

  const db: any = {
    store,
    select(selection?: Row) {
      return new SelectQuery(selection);
    },
    insert(table: object) {
      return {
        values: async (payload: Row | Row[]) => {
          const rows = Array.isArray(payload) ? payload : [payload];
          const tableName = getTableName(table);
          let lastId = 0;
          for (const row of rows) {
            const nextId = (idCounters.get(tableName) ?? 0) + 1;
            idCounters.set(tableName, nextId);
            lastId = nextId;
            const now = new Date("2026-01-01T00:00:00.000Z");
            store[tableName].push({
              ...(row.createdAt === undefined ? { createdAt: now } : {}),
              ...(row.updatedAt === undefined ? { updatedAt: now } : {}),
              ...row,
              id: nextId,
            });
          }
          return { insertId: lastId };
        },
      };
    },
    update(table: object) {
      return {
        set: (updates: Row) => ({
          where: async (condition: Condition) => {
            const tableName = getTableName(table);
            store[tableName] = store[tableName].map((row) => (matches(condition, row) ? { ...row, ...updates } : row));
          },
        }),
      };
    },
    delete(table: object) {
      return {
        where: async (condition: Condition) => {
          const tableName = getTableName(table);
          store[tableName] = store[tableName].filter((row) => !matches(condition, row));
        },
      };
    },
    transaction: async <T>(callback: (tx: typeof db) => Promise<T>) => callback(db),
  };

  return db;
}

function createContext(): TrpcContext {
  return {
    user: {
      id: 7,
      openId: "user-7",
      email: "user@example.com",
      name: "User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { headers: {}, protocol: "http" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(() => {
  fakeDb = createFakeDb();
  zipFiles = [{ path: "main.go", fileName: "main.go", content: "package main", language: "go", size: 12 }];
  importWarnings = [{ code: "IMPORT_ENCODING_DETECTED", message: "Detected Big5 encoding.", filePath: "legacy.pas" }];
  analyzerResult = createAnalysisResultFixture({
    projectId: 1,
    status: "partial",
    symbols: [{ stableKey: "main.go::main::1", name: "main", type: "function", file: "main.go", startLine: 1, endLine: 3, signature: "func main()" }],
    fieldReferences: [{ table: "dbo.Users", field: "Name", type: "read", file: "main.go", line: 2, symbolStableKey: "main.go::main::1", symbolName: "main" }],
    risks: [{ title: "Dynamic SQL review", description: "Manual review is required.", severity: "medium", category: "other", sourceFile: "main.go", lineNumber: 2 }],
    rules: [{ ruleType: "validation", name: "review_user_name_reads", description: "Review dbo.Users.Name usage.", sourceFile: "main.go", lineNumber: 2 }],
    warnings: [{ code: "HEURISTIC_ANALYSIS", message: "best-effort", level: "note", heuristic: true }],
    flowDocument: "# FLOW",
    dataDependencyDocument: "# DATA_DEPENDENCY",
    risksDocument: "# RISKS",
    rulesYaml: "rules: []",
    riskScore: 0,
    metrics: {
      fileCount: 1,
      eligibleFileCount: 1,
      analyzedFileCount: 1,
      skippedFileCount: 0,
      heuristicFileCount: 1,
      degradedFileCount: 1,
      symbolCount: 1,
      dependencyCount: 0,
      fieldCount: 1,
      fieldDependencyCount: 1,
      riskCount: 1,
      ruleCount: 1,
      warningCount: 1,
    },
  });
});

describe("appRouter integration", () => {
  it("supports create, queued import, queued analysis, snapshot, paged reads, and download flows", async () => {
    const { appRouter } = await import("./routers");
    const { waitForAllProjectJobsForTests, waitForProjectJobForTests } = await import("./services/projectWorkflow");
    const caller = appRouter.createCaller(createContext());

    const created = await caller.projects.create({
      name: "integration-project",
      focusLanguage: "go",
      sourceType: "upload",
    });
    expect(created.projectId).toBe(1);

    const importJob = await caller.projects.uploadFiles({
      projectId: created.projectId,
      zipContent: "encoded",
    });
    expect(importJob.status).toBe("queued");
    await waitForProjectJobForTests(importJob.jobId);
    await waitForAllProjectJobsForTests();

    const projectAfterImport = await caller.projects.getById(created.projectId);
    expect(projectByIdOutputSchema.parse(projectAfterImport)).toEqual(projectAfterImport);
    expect(projectAfterImport?.importWarningsJson).toEqual(importWarnings);
    expect(projectAfterImport?.latestJob?.type).toBe("analyze");
    expect(projectAfterImport?.latestJob?.status).toBe("completed");

    const analyzeJobId = projectAfterImport?.latestJob?.id ?? -1;
    const analyzeJobStatus = await caller.jobs.getById(analyzeJobId);
    expect(jobByIdOutputSchema.parse(analyzeJobStatus)).toEqual(analyzeJobStatus);
    expect(analyzeJobStatus).toMatchObject({
      id: analyzeJobId,
      projectId: created.projectId,
      type: "analyze",
      status: "completed",
    });

    const snapshot = await caller.analysis.getSnapshot(created.projectId);
    expect(analysisSnapshotOutputSchema.parse(snapshot)).toEqual(snapshot);
    expect(snapshot.report?.status).toBe("partial");
    expect(snapshot.importWarnings).toEqual(importWarnings);
    expect(snapshot.totals.symbols).toBe(1);

    const symbolsPage = await caller.analysis.getSymbolsPage({
      projectId: created.projectId,
      page: 1,
      pageSize: 25,
    });
    expect(symbolsPageOutputSchema.parse(symbolsPage)).toEqual(symbolsPage);
    expect(symbolsPage.items).toHaveLength(1);
    expect(symbolsPage.total).toBe(1);

    const fieldsPage = await caller.analysis.getFieldsPage({
      projectId: created.projectId,
      page: 1,
      pageSize: 25,
    });
    expect(fieldsPageOutputSchema.parse(fieldsPage)).toEqual(fieldsPage);
    expect(fieldsPage.items).toEqual([expect.objectContaining({ tableName: "dbo.Users", fieldName: "Name" })]);

    const risksPage = await caller.analysis.getRisksPage({
      projectId: created.projectId,
      page: 1,
      pageSize: 25,
    });
    expect(risksPageOutputSchema.parse(risksPage)).toEqual(risksPage);
    expect(risksPage.items).toEqual([expect.objectContaining({ title: "Dynamic SQL review", severity: "medium" })]);

    const projectBeforeDownload = await caller.projects.getById(created.projectId);
    expect(projectBeforeDownload?.sourceFingerprint).toBeTruthy();
    const runs = await caller.analysis.listRuns({
      projectId: created.projectId,
      page: 1,
      pageSize: 10,
    });
    expect(analysisRunsPageOutputSchema.parse(runs)).toEqual(runs);
    expect(runs.items).toHaveLength(1);
    expect(runs.items[0].sourceFingerprint).toBe(projectBeforeDownload?.sourceFingerprint);
    const persistedRun = fakeDb.store.analysisResults.find((row: Row) => Number(row.projectId) === created.projectId);
    expect(persistedRun).toBeTruthy();
    parseAnalysisSnapshotStrict(String(persistedRun?.snapshotJson ?? ""));

    const archive = await caller.analysis.downloadReport({
      projectId: created.projectId,
      format: "zip",
    });
    expect(reportArchivePayloadSchema.parse(archive)).toEqual(archive);
    expect(archive.mimeType).toBe("application/zip");

    const zip = await JSZip.loadAsync(Buffer.from(archive.base64, "base64"));
    const metadata = zip.file("metadata.json");
    expect(metadata).toBeTruthy();
    const metadataJson = JSON.parse(await metadata!.async("text")) as Record<string, unknown>;
    expect(metadataJson.projectId).toBe(created.projectId);
    expect(metadataJson.runNumber).toBe(1);
    expect(typeof metadataJson.analyzerVersion).toBe("string");
    expect(metadataJson.snapshotSchemaVersion).toBe(1);
    expect(metadataJson.sourceFingerprint).toBe(projectBeforeDownload?.sourceFingerprint);
    expect(metadataJson.confidence).toEqual(expect.objectContaining({ score: expect.any(Number), level: expect.any(String) }));

    for (const expectedPath of [
      "FLOW.md",
      "DATA_DEPENDENCY.md",
      "RISKS.md",
      "RULES.yaml",
      "IMPACT_ANALYSIS.md",
      "EXECUTIVE_SUMMARY.md",
      "metadata.json",
      "PROJECT_OVERVIEW.md",
      "FILE_INVENTORY.md",
      "DELPHI_FIELD_ACCESS.md",
      "DELPHI_EVENT_MAP.md",
      "DELPHI_DATA_BINDINGS.md",
      "LIMITATIONS.md",
      "FULL_FINDINGS.json",
      "impact-analysis.json",
      "import-warnings.json",
      "analysis-summary.json",
    ]) {
      expect(zip.file(expectedPath), expectedPath).toBeTruthy();
    }
    await expect(zip.file("EXECUTIVE_SUMMARY.md")!.async("text")).resolves.toContain("Project Summary");
    await expect(zip.file("PROJECT_OVERVIEW.md")!.async("text")).resolves.toContain("Project name: integration-project");
    await expect(zip.file("FILE_INVENTORY.md")!.async("text")).resolves.toContain("main.go");
    await expect(zip.file("LIMITATIONS.md")!.async("text")).resolves.toContain("dynamic SQL");
    const fullFindings = JSON.parse(await zip.file("FULL_FINDINGS.json")!.async("text")) as {
      metadata: { projectName: string; confidence: unknown };
      confidence: unknown;
      symbols: unknown[];
      fieldAccesses: unknown[];
      importWarnings: unknown[];
      analyzerWarnings: unknown[];
    };
    expect(fullFindings.metadata.projectName).toBe("integration-project");
    expect(fullFindings.metadata.confidence).toEqual(expect.objectContaining({ score: expect.any(Number), level: expect.any(String) }));
    expect(fullFindings.confidence).toEqual(expect.objectContaining({ score: expect.any(Number), breakdown: expect.any(Array) }));
    expect(fullFindings.symbols).toHaveLength(1);
    expect(fullFindings.fieldAccesses).toEqual([]);
    expect(fullFindings.importWarnings).toEqual(importWarnings);
    expect(fullFindings.analyzerWarnings).toHaveLength(3);

    const summary = zip.file("analysis-summary.json");
    expect(summary).toBeTruthy();
    const summaryJson = JSON.parse(await summary!.async("text")) as Record<string, unknown>;
    expect(String(summaryJson.limitationSummary)).toContain("legacy impact review assistant");
    expect(summaryJson.confidence).toEqual(expect.objectContaining({ score: expect.any(Number), level: expect.any(String) }));

    const source = {projectId:created.projectId, runId:runs.items[0].id, path:"main.go"};
    expect(await caller.analysis.getSource(source)).toBe("package main");
    expect(await caller.analysis.getSource({...source,path:"missing.go"})).toBeNull();
    const other = createContext();
    other.user = {...other.user!, id:99};
    await expect(appRouter.createCaller(other).analysis.getSource(source)).rejects.toThrow();
    const adviceInput = {projectId: created.projectId,runId: source.runId,provider:"openai",consent:true} as const;
    const outbound = vi.spyOn(globalThis,"fetch").mockRejectedValue(new Error("no live requests"));
    try {
      vi.stubEnv("AI_ENABLED","false");
      expect(await caller.analysis.aiAdvice(adviceInput)).toEqual({status:"disabled"});
      vi.stubEnv("AI_ENABLED","true");
      vi.stubEnv("AI_PROVIDER","openai");
      vi.stubEnv("OPENAI_API_KEY","test-secret");
      vi.stubEnv("OPENAI_MODEL","test-model");
      expect(await caller.analysis.aiOptions()).toEqual(["openai"]);
      await expect(caller.analysis.aiAdvice({...adviceInput,consent:false} as unknown as typeof adviceInput)).rejects.toThrow();
      await expect(appRouter.createCaller(other).analysis.aiAdvice(adviceInput)).rejects.toThrow();
      expect(outbound).not.toHaveBeenCalled();
      await expect(caller.analysis.aiAdvice(adviceInput)).rejects.toThrow("連線失敗");
      expect(outbound).toHaveBeenCalledOnce();
      expect(await caller.analysis.getSource(source)).toBe("package main");
    } finally {
      outbound.mockRestore();
      vi.unstubAllEnvs();
    }
    zipFiles[0].content="package revised";
    const reimport = await caller.projects.uploadFiles({projectId:created.projectId,zipContent:"encoded"});
    await waitForProjectJobForTests(reimport.jobId);
    await waitForAllProjectJobsForTests();
    const updated = await caller.analysis.listRuns({projectId:created.projectId,page:1,pageSize:10});
    expect(updated.items).toHaveLength(2);
    const compareRunId = updated.items[0].id;
    expect(await caller.analysis.getSource(source)).toBeNull();
    expect(await caller.analysis.getSource({...source,runId:compareRunId})).toBe("package revised");
    const diff = await caller.analysis.getDiff({projectId:created.projectId,baseRunId:source.runId,compareRunId});
    expect(diff.files.changed.total).toBe(1);
  }, 10_000);

  it("lists only the current user's projects and jobs", async () => {
    const { appRouter } = await import("./routers");
    fakeDb.store.projects.push(
      { id: 1, userId: 7, name: "owned-a", language: "go", sourceType: "upload", status: "completed", sourceFingerprint: "owned-a-source" },
      { id: 2, userId: 7, name: "owned-b", language: "sql", sourceType: "git", status: "ready" },
      { id: 3, userId: 99, name: "other-user", language: "go", sourceType: "upload", status: "completed" }
    );
    fakeDb.store.analysisResults.push(
      { id: 1, projectId: 1, status: "partial", sourceFingerprint: "owned-a-source" },
      { id: 2, projectId: 3, status: "completed" }
    );
    fakeDb.store.projectJobs.push(
      { id: 1, projectId: 1, userId: 7, type: "analyze", status: "completed", progress: 100 },
      { id: 2, projectId: 3, userId: 99, type: "analyze", status: "failed", progress: 100 }
    );

    const caller = appRouter.createCaller(createContext());
    const projects = await caller.projects.list();
    expect(projectsListOutputSchema.parse(projects)).toEqual(projects);

    expect(projects).toEqual([
      expect.objectContaining({ id: 2, analysisStatus: "pending", latestJob: null }),
      expect.objectContaining({ id: 1, analysisStatus: "partial", latestJob: expect.objectContaining({ id: 1 }) }),
    ]);
    expect(projects.some((project) => project.id === 3)).toBe(false);
  });

  it("uses deterministic current-source analysis status for project list and getById", async () => {
    const { appRouter } = await import("./routers");
    const createdAt = (day: number) => new Date(`2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`);
    fakeDb.store.projects.push(
      { id: 1, userId: 7, name: "multi-run", language: "go", sourceType: "upload", status: "completed", sourceFingerprint: "fp-a", importWarningsJson: [] },
      { id: 2, userId: 7, name: "newer-completed", language: "go", sourceType: "upload", status: "completed", sourceFingerprint: "fp-b", importWarningsJson: [] },
      { id: 3, userId: 7, name: "newer-failed-retains-usable", language: "go", sourceType: "upload", status: "failed", sourceFingerprint: "fp-c", importWarningsJson: [] },
      { id: 4, userId: 7, name: "outdated-source", language: "go", sourceType: "upload", status: "ready", sourceFingerprint: "fp-current", importWarningsJson: [] },
      { id: 5, userId: 7, name: "no-usable-current", language: "go", sourceType: "upload", status: "failed", sourceFingerprint: "fp-e", importWarningsJson: [] },
      { id: 6, userId: 7, name: "row-order-proof", language: "go", sourceType: "upload", status: "completed", sourceFingerprint: "fp-f", importWarningsJson: [] }
    );
    fakeDb.store.analysisResults.push(
      { id: 100, projectId: 1, runNumber: 1, status: "completed", sourceFingerprint: "fp-a", createdAt: createdAt(1) },
      { id: 101, projectId: 1, runNumber: 3, status: "partial", sourceFingerprint: "fp-a", createdAt: createdAt(3) },
      { id: 200, projectId: 2, runNumber: 1, status: "completed", sourceFingerprint: "fp-b", createdAt: createdAt(1) },
      { id: 201, projectId: 2, runNumber: 2, status: "completed_with_warnings", sourceFingerprint: "fp-b", createdAt: createdAt(2) },
      { id: 301, projectId: 3, runNumber: 2, status: "failed", sourceFingerprint: "fp-c", createdAt: createdAt(3) },
      { id: 300, projectId: 3, runNumber: 1, status: "completed", sourceFingerprint: "fp-c", createdAt: createdAt(1) },
      { id: 400, projectId: 4, runNumber: 5, status: "completed", sourceFingerprint: "fp-old", createdAt: createdAt(5) },
      { id: 500, projectId: 5, runNumber: 1, status: "failed", sourceFingerprint: "fp-e", createdAt: createdAt(1) },
      { id: 601, projectId: 6, runNumber: 1, status: "completed", sourceFingerprint: "fp-f", createdAt: createdAt(1) },
      { id: 600, projectId: 6, runNumber: 2, status: "partial", sourceFingerprint: "fp-f", createdAt: createdAt(2) }
    );

    const caller = appRouter.createCaller(createContext());
    const list = await caller.projects.list();
    const byId = new Map(list.map((project) => [project.id, project.analysisStatus]));

    expect(byId.get(1)).toBe("partial");
    expect(byId.get(2)).toBe("completed_with_warnings");
    expect(byId.get(3)).toBe("completed");
    expect(byId.get(4)).toBe("pending");
    expect(byId.get(5)).toBe("failed");
    expect(byId.get(6)).toBe("partial");

    for (const projectId of [1, 2, 3, 4, 5, 6]) {
      const project = await caller.projects.getById(projectId);
      expect(project?.analysisStatus).toBe(byId.get(projectId));
    }
  });

  it("rejects oversized page sizes through the shared zod contract", async () => {
    const { appRouter } = await import("./routers");
    fakeDb.store.projects.push({ id: 1, userId: 7, name: "owned-a", language: "go", sourceType: "upload", status: "completed" });
    const caller = appRouter.createCaller(createContext());

    await expect(
      caller.analysis.getSymbolsPage({
        projectId: 1,
        page: 1,
        pageSize: 101,
      })
    ).rejects.toThrow(/100/);
  });

  it("validates project creation boundaries through the shared input schema", async () => {
    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller(createContext());

    await expect(caller.projects.create({ name: "   ", focusLanguage: "go", sourceType: "upload" })).rejects.toThrow(/Project name is required/);
    await expect(caller.projects.create({ name: "x".repeat(256), focusLanguage: "go", sourceType: "upload" })).rejects.toThrow(/255/);
    await expect(
      caller.projects.create({ name: "valid", focusLanguage: "go", sourceType: "upload", description: "x".repeat(2001) })
    ).rejects.toThrow(/2000/);

    const created = await caller.projects.create({
      name: `  ${"x".repeat(255)}  `,
      focusLanguage: "go",
      sourceType: "upload",
      description: `  ${"d".repeat(2000)}  `,
    });
    expect(created.projectId).toBe(1);
    expect(fakeDb.store.projects[0]).toMatchObject({
      name: "x".repeat(255),
      description: "d".repeat(2000),
    });
  });

  it("blocks project deletion while an active job still exists", async () => {
    const { appRouter } = await import("./routers");
    fakeDb.store.projects.push({
      id: 1,
      userId: 7,
      name: "busy-project",
      language: "go",
      sourceType: "upload",
      status: "importing",
      importWarningsJson: [],
    });
    fakeDb.store.projectJobs.push({
      id: 1,
      projectId: 1,
      userId: 7,
      type: "import_zip",
      status: "queued",
      progress: 0,
      errorCode: null,
      errorMessage: null,
      payloadJson: JSON.stringify({ type: "import_zip", tempFilePath: "C:/tmp/busy.zip" }),
      activeKey: "active",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      startedAt: null,
      finishedAt: null,
    });

    const caller = appRouter.createCaller(createContext());

    await expect(caller.projects.delete(1)).rejects.toMatchObject({
      message: expect.stringContaining("queued or running"),
    });
    expect(fakeDb.store.projects).toHaveLength(1);
    expect(fakeDb.store.projectJobs).toHaveLength(1);
  });

  it("limits the legacy base64 ZIP endpoint to small compatibility payloads", async () => {
    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller(createContext());

    await caller.projects.create({
      name: "legacy-upload-project",
      focusLanguage: "go",
      sourceType: "upload",
    });

    const oversizedBase64 = Buffer.alloc(MAX_LEGACY_BASE64_ZIP_BYTES + 1, 1).toString("base64");

    await expect(
      caller.projects.uploadFiles({
        projectId: 1,
        zipContent: oversizedBase64,
      })
    ).rejects.toThrow(/Legacy ZIP upload is limited to 2MB/);
  });
});
