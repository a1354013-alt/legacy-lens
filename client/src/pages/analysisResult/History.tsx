import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import { analysisStatusLabel } from "@/locales/uiLabels";
import { type AnalysisDiff } from "@shared/contracts";
import { AlertTriangle, Loader2 } from "lucide-react";
import { PaginationControls } from "./components";
import { Evidence, useOpenSource } from "./Evidence";
import { runLabels } from "./runLabels";
import type { PanelProps } from "./Workspace";
export function History({ model, projectId }: PanelProps) {
  const {
    setActiveTab,
    runPage,
    setRunPage,
    setSelectedRunId,
    inspectedRunId,
    inspectRun,
    returnToCurrentSource,
    isInspectingHistoricalRun,
    compareBaseRunId,
    compareRunId,
    setFlowTracePage,
    downloadingRunId,
    isDiffDownloading,
    analysisRunsQuery,
    selectedRunQuery,
    diffQuery,
    setBaselineMutation,
    clearBaselineMutation,
    snapshot,
    handleDownloadHistoricalReport,
    handleDownloadComparison,
    selectCompareBaseRun,
    selectCompareRun,
    canDownloadComparison,
  } = model;
  const { runs, getRunNumberLabel } = runLabels(model);
  const comparisonBaseLabel = diffQuery?.data
    ? t("analysisV11.diff.baseRun", { runNumber: diffQuery.data.baseRun.runNumber })
    : getRunNumberLabel(compareBaseRunId);
  const comparisonCompareLabel = diffQuery?.data
    ? t("analysisV11.diff.compareRun", { runNumber: diffQuery.data.compareRun.runNumber })
    : getRunNumberLabel(compareRunId);
  const openSource = useOpenSource();
  return (
    <TabsContent value="history" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isInspectingHistoricalRun ? "outline" : "default"}>
            {isInspectingHistoricalRun ? t("analysisV11.runSource.historical") : t("analysisV11.runSource.current")}
          </Badge>
          <span className="font-medium text-slate-950">{getRunNumberLabel(inspectedRunId)}</span>
        </div>
        {isInspectingHistoricalRun ? (
          <Button size="sm" variant="outline" onClick={returnToCurrentSource}>
            {t("analysisV11.runSource.returnToCurrent")}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-900 p-3 text-sm text-white">
        <span>基準 · {compareBaseRunId ? comparisonBaseLabel : "未選取"}</span> →{" "}
        <span>比較 · {compareRunId ? comparisonCompareLabel : "未選取"}</span>
        <button
          className="ml-auto underline disabled:opacity-40"
          disabled={!compareRunId || !compareBaseRunId}
          onClick={() => {
            model.setCompareBaseRunId(compareRunId);
            model.setCompareRunId(compareBaseRunId);
          }}
        >
          交換
        </button>
        <button
          className="underline"
          onClick={() => {
            model.setCompareBaseRunId(null);
            model.setCompareRunId(null);
          }}
        >
          清除選取
        </button>
        {compareRunId && compareBaseRunId && (
          <a
            href="#comparison"
            onClick={e => {
              e.preventDefault();
              document.getElementById("comparison")?.scrollIntoView();
            }}
          >
            查看差異 ↓
          </a>
        )}
      </div>
      {analysisRunsQuery?.isLoading && <p>載入版本中…</p>}
      <PaginationControls
        total={analysisRunsQuery?.data?.total ?? 0}
        page={analysisRunsQuery?.data?.page ?? runPage}
        pageCount={analysisRunsQuery?.data?.pageCount ?? 0}
        onPrev={() => setRunPage(value => Math.max(1, value - 1))}
        onNext={() => setRunPage(value => value + 1)}
      />
      {analysisRunsQuery?.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("analysisV11.history.loadFailedTitle")}</AlertTitle>
          <AlertDescription>{analysisRunsQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-3">
        {runs.map(run => (
          <Card key={run.id} className="gap-2 py-3">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>{t("analysisV11.history.runTitle", { runNumber: run.runNumber })}</CardTitle>
                  <CardDescription>
                    {run.createdAt.toLocaleString()} /{" "}
                    {run.sourceFingerprint?.slice(0, 12) ?? t("analysisV11.history.noFingerprint")}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={run.status === "partial" ? "secondary" : "outline"}>
                    {analysisStatusLabel(run.status)}
                  </Badge>
                  {snapshot?.report?.id === run.id ? <Badge>{t("analysisV11.runSource.current")}</Badge> : null}
                  {run.isLatestUsable ? <Badge>{t("analysisV11.runSource.latestUsable")}</Badge> : null}
                  {run.isBaseline ? <Badge variant="secondary">{t("analysisV11.runSource.baseline")}</Badge> : null}
                  {snapshot?.report?.id !== run.id ? (
                    <Badge variant="outline">{t("analysisV11.runSource.historical")}</Badge>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid gap-2 md:grid-cols-4">
                <span>{t("analysisV11.history.files", { count: run.metricsSummary.files })}</span>
                <span>{t("analysisV11.history.symbols", { count: run.metricsSummary.symbols })}</span>
                <span>{t("analysisV11.history.risks", { count: run.riskCount })}</span>
                <span>
                  {t("analysisV11.history.confidence", {
                    value: run.confidence
                      ? `${run.confidence.score}/100 ${run.confidence.level}`
                      : t("analysisV11.history.unknownConfidence"),
                  })}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => openSource({ runId: run.id })}>
                  原始碼
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedRunId(run.id);
                    inspectRun(run.id);
                  }}
                >
                  {t("analysisV11.history.details")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    inspectRun(run.id);
                    setActiveTab("buildDoctor");
                  }}
                >
                  {t("analysisV11.history.buildDoctor")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    inspectRun(run.id);
                    setFlowTracePage(1);
                    setActiveTab("flow");
                  }}
                >
                  {t("analysisV11.history.flow")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setBaselineMutation?.mutate({ projectId, runId: run.id })}
                  disabled={setBaselineMutation?.isPending}
                >
                  {t("analysisV11.history.setBaseline")}
                </Button>
                {run.isBaseline ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => clearBaselineMutation?.mutate(projectId)}
                    disabled={clearBaselineMutation?.isPending}
                  >
                    {t("analysisV11.history.clearBaseline")}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  aria-pressed={run.id === compareBaseRunId}
                  className="aria-pressed:bg-blue-100"
                  onClick={() => selectCompareBaseRun(run.id)}
                >
                  {t("analysisV11.history.useAsBase")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-pressed={run.id === compareRunId}
                  className="aria-pressed:bg-blue-100"
                  onClick={() => selectCompareRun(run.id)}
                >
                  {t("analysisV11.history.compareTo")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleDownloadHistoricalReport(run.id)}
                  disabled={downloadingRunId === run.id}
                >
                  {downloadingRunId === run.id ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                  {t("analysisV11.history.downloadReport")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {!analysisRunsQuery?.isLoading &&
        !analysisRunsQuery?.error &&
        (analysisRunsQuery?.data?.items.length ?? 0) === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-600">
              {t("analysisV11.history.empty")}
            </CardContent>
          </Card>
        ) : null}
      </div>
      {selectedRunQuery?.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("analysisV11.history.selectedRunLoadFailedTitle")}</AlertTitle>
          <AlertDescription>{selectedRunQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {selectedRunQuery?.data ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {t("analysisV11.history.selectedRunTitle", { runNumber: selectedRunQuery.data.runNumber })}
            </CardTitle>
            <CardDescription>
              {selectedRunQuery.data.snapshotWarning ?? t("analysisV11.history.selectedRunSnapshotReady")}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm md:grid-cols-3">
            <span>{t("analysisV11.history.analyzer", { value: selectedRunQuery.data.analyzerVersion })}</span>
            <span>{t("analysisV11.history.warnings", { count: selectedRunQuery.data.warningCount })}</span>
            <span>
              {t("analysisV11.history.job", { value: selectedRunQuery.data.jobId ?? t("analysisV11.history.noJob") })}
            </span>
          </CardContent>
        </Card>
      ) : null}
      {compareBaseRunId && compareRunId ? (
        <Card>
          <CardHeader>
            <CardTitle id="comparison">{t("analysisV11.diff.title")}</CardTitle>
            <CardDescription>
              {t("analysisV11.diff.comparing", { base: comparisonBaseLabel, compare: comparisonCompareLabel })}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {compareBaseRunId === compareRunId ? (
              <Alert variant="warning">
                <AlertTriangle className="size-4" />
                <AlertTitle>{t("analysisV11.diff.sameRunTitle")}</AlertTitle>
                <AlertDescription>{t("analysisV11.diff.sameRunDescription")}</AlertDescription>
              </Alert>
            ) : null}
            {diffQuery?.isLoading ? <p className="text-slate-600">{t("analysisV11.diff.loading")}</p> : null}
            {diffQuery?.error ? <p className="text-red-600">{diffQuery.error.message}</p> : null}
            {diffQuery?.data ? (
              <>
                <AnalysisDiffPanel diff={diffQuery.data} />
                {diffQuery.data.truncated ? (
                  <Alert variant="warning">
                    <AlertTriangle className="size-4" />
                    <AlertTitle>{t("analysisV11.diff.truncatedTitle")}</AlertTitle>
                    <AlertDescription>{t("analysisV11.diff.truncatedDescription")}</AlertDescription>
                  </Alert>
                ) : null}
              </>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleDownloadComparison()}
                disabled={!canDownloadComparison || isDiffDownloading}
              >
                {isDiffDownloading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {t("analysisV11.diff.download")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </TabsContent>
  );
}
type DiffBucket = {
  items: unknown[];
  total: number;
  displayed: number;
  truncated: boolean;
};

function AnalysisDiffPanel({ diff }: { diff: AnalysisDiff }) {
  const metricEntries = Object.entries(diff.metricsDelta).filter(([, value]) => value !== 0);
  const sections: Array<{ title: string; buckets: Array<{ label: string; bucket: DiffBucket; changed?: boolean }> }> = [
    {
      title: t("analysisV11.diff.files"),
      buckets: [
        { label: t("analysisV11.diff.added"), bucket: diff.files.added },
        { label: t("analysisV11.diff.removed"), bucket: diff.files.removed },
        { label: t("analysisV11.diff.changed"), bucket: diff.files.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.fields"),
      buckets: [
        { label: t("analysisV11.diff.added"), bucket: diff.fields.added },
        { label: t("analysisV11.diff.removed"), bucket: diff.fields.removed },
        { label: t("analysisV11.diff.changed"), bucket: diff.fields.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.fieldDependencies"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.fieldDependencies.introduced },
        { label: t("analysisV11.diff.removed"), bucket: diff.fieldDependencies.removed },
        { label: t("analysisV11.diff.changed"), bucket: diff.fieldDependencies.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.risks"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.risks.introduced },
        { label: t("analysisV11.diff.resolved"), bucket: diff.risks.resolved },
        { label: t("analysisV11.diff.changed"), bucket: diff.risks.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.rules"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.rules.introduced },
        { label: t("analysisV11.diff.resolved"), bucket: diff.rules.resolved },
        { label: t("analysisV11.diff.changed"), bucket: diff.rules.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.delphiEvents"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.delphiEvents.introduced },
        { label: t("analysisV11.diff.removed"), bucket: diff.delphiEvents.removed },
        { label: t("analysisV11.diff.resolutionChanged"), bucket: diff.delphiEvents.resolutionChanged, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.dataBindings"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.dataBindings.introduced },
        { label: t("analysisV11.diff.removed"), bucket: diff.dataBindings.removed },
        { label: t("analysisV11.diff.changed"), bucket: diff.dataBindings.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.buildDoctor"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.buildDoctor.introduced },
        { label: t("analysisV11.diff.resolved"), bucket: diff.buildDoctor.resolved },
        { label: t("analysisV11.diff.changed"), bucket: diff.buildDoctor.changed, changed: true },
      ],
    },
    {
      title: t("analysisV11.diff.flowTraces"),
      buckets: [
        { label: t("analysisV11.diff.introduced"), bucket: diff.flowTraces.introduced },
        { label: t("analysisV11.diff.removed"), bucket: diff.flowTraces.removed },
        { label: t("analysisV11.diff.changed"), bucket: diff.flowTraces.changed, changed: true },
      ],
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-2 md:grid-cols-3">
        <span>{t("analysisV11.diff.baseRun", { runNumber: diff.baseRun.runNumber })}</span>
        <span>{t("analysisV11.diff.compareRun", { runNumber: diff.compareRun.runNumber })}</span>
        <span>{t("analysisV11.diff.buildScoreDelta", { value: diff.buildDoctor.scoreDelta })}</span>
      </div>
      <DiffMetricSection entries={metricEntries} />
      <Accordion type="multiple" className="space-y-3">
        {sections.map(section => (
          <AccordionItem key={section.title} value={section.title} className="rounded-lg border bg-white px-4">
            <AccordionTrigger aria-label={section.title} className="py-3 hover:no-underline">
              <span className="font-medium text-slate-950">{section.title}</span>
              <Badge variant="secondary">{section.buckets.reduce((n, b) => n + b.bucket.total, 0)}</Badge>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              {section.buckets.map(bucket => (
                <DiffBucketSection
                  baseId={diff.baseRun.id}
                  compareId={diff.compareRun.id}
                  key={`${section.title}:${bucket.label}`}
                  label={bucket.label}
                  bucket={bucket.bucket}
                  changed={bucket.changed}
                />
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

function DiffMetricSection({ entries }: { entries: Array<[string, number]> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("analysisV11.diff.metricDeltas")}</CardTitle>
        <CardDescription>{`${t("analysisV11.diff.total", { count: entries.length })} / ${t("analysisV11.diff.displayed", { count: entries.length })}`}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {entries.length ? (
          entries.map(([key, value]) => (
            <div key={key} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <span className="font-medium text-slate-950">{key}</span>
              <Badge variant={value > 0 ? "default" : "secondary"}>{value > 0 ? `+${value}` : value}</Badge>
            </div>
          ))
        ) : (
          <p className="text-slate-500">{t("analysisV11.diff.noMetricDeltas")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function DiffBucketSection({
  baseId,
  compareId,
  label,
  bucket,
  changed = false,
}: {
  baseId: number;
  compareId: number;
  label: string;
  bucket: DiffBucket;
  changed?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-lg border px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-medium text-slate-950">{label}</h4>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{t("analysisV11.diff.total", { count: bucket.total })}</Badge>
          <Badge variant="outline">{t("analysisV11.diff.displayed", { count: bucket.displayed })}</Badge>
          {bucket.truncated ? <Badge variant="secondary">{t("analysisV11.diff.truncated")}</Badge> : null}
        </div>
      </div>
      {bucket.items.length ? (
        <div className="space-y-2">
          {bucket.items.map((item, index) => (
            <DiffEntry baseId={baseId} compareId={compareId} key={`${label}:${index}`} item={item} changed={changed} />
          ))}
        </div>
      ) : (
        <p className="text-slate-500">{t("analysisV11.diff.emptyBucket")}</p>
      )}
    </div>
  );
}

function DiffEvidence({ item, runId }: { item: unknown; runId: number }) {
  if (!item || typeof item !== "object") return null;
  const value = item as Record<string, unknown>;
  const path = value.path ?? value.sourceFile ?? value.file ?? value.filePath;
  const line = value.lineNumber ?? value.line ?? value.startLine;
  return typeof path === "string" && runId ? (
    <Evidence runId={runId} path={path} line={typeof line === "number" ? line : undefined}>
      查看此版原始碼 ↗
    </Evidence>
  ) : null;
}
function DiffEntry({
  baseId,
  compareId,
  item,
  changed,
}: {
  baseId: number;
  compareId: number;
  item: unknown;
  changed: boolean;
}) {
  if (changed && isChangedDiffEntry(item)) {
    return (
      <div className="grid gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-2">
        <div>
          <p className="mb-1 font-medium text-slate-950">{t("analysisV11.diff.before")}</p>
          <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">
            {formatDiffValue(item.before)}
          </pre>
          <DiffEvidence item={item.before} runId={baseId} />
        </div>
        <div>
          <p className="mb-1 font-medium text-slate-950">{t("analysisV11.diff.after")}</p>
          <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">
            {formatDiffValue(item.after)}
          </pre>
          <DiffEvidence item={item.after} runId={compareId} />
        </div>
      </div>
    );
  }

  return (
    <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
      {formatDiffValue(item)}
    </pre>
  );
}

function isChangedDiffEntry(item: unknown): item is { before: unknown; after: unknown } {
  return typeof item === "object" && item !== null && "before" in item && "after" in item;
}

function formatDiffValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value, null, 2);
}
