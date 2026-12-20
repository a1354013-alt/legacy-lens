import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import {
  analysisEntityTypeLabel,
  confidenceLevelLabel,
  fieldOperationLabel,
  flowStatusLabel,
} from "@/locales/uiLabels";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { PaginationControls } from "./components";
import { FlowNode } from "./Evidence";
import { FilterCard, MetricCard } from "./PanelParts";
import { runLabels } from "./runLabels";
import type { PanelProps } from "./Workspace";
export function Flow({ model }: PanelProps) {
  const {
    inspectedRunId,
    returnToCurrentSource,
    isInspectingHistoricalRun,
    flowTraceSearch,
    setFlowTraceSearch,
    flowTraceForm,
    setFlowTraceForm,
    flowTraceComponent,
    setFlowTraceComponent,
    flowTraceEvent,
    setFlowTraceEvent,
    flowTraceStatus,
    setFlowTraceStatus,
    flowTraceTable,
    setFlowTraceTable,
    flowTraceOperation,
    setFlowTraceOperation,
    flowTraceConfidence,
    setFlowTraceConfidence,
    flowTracePage,
    setFlowTracePage,
    resetFlowTraceFilters,
    flowTraceSummaryQuery,
    flowTracesQuery,
  } = model;
  const [selectedKey, setSelectedKey] = useState("");
  const traces = flowTracesQuery?.data?.items ?? [];
  const selected = traces.find(trace => trace.stableKey === selectedKey) ?? traces[0];
  const [expandedFlowSteps, setExpandedFlowSteps] = useState<Record<string, boolean>>({});
  const { getRunNumberLabel } = runLabels(model);
  return (
    <TabsContent value="flow" className="space-y-4">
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
      {flowTraceSummaryQuery?.data?.globalTruncated ? (
        <Alert variant="warning">
          <AlertTriangle className="size-4" />
          <AlertTitle>{t("analysisV11.flow.globalTruncatedTitle")}</AlertTitle>
          <AlertDescription>{t("analysisV11.flow.globalTruncatedDescription")}</AlertDescription>
        </Alert>
      ) : null}
      {flowTraceSummaryQuery?.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("analysisV11.flow.summaryLoadFailedTitle")}</AlertTitle>
          <AlertDescription>{flowTraceSummaryQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid rounded-lg border bg-white py-1 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard title={t("analysisV11.flow.traces")} value={flowTraceSummaryQuery?.data?.total ?? 0} />
        <MetricCard title={t("analysisV11.flow.complete")} value={flowTraceSummaryQuery?.data?.complete ?? 0} />
        <MetricCard title={t("analysisV11.flow.partial")} value={flowTraceSummaryQuery?.data?.partial ?? 0} />
        <MetricCard title={t("analysisV11.flow.unresolved")} value={flowTraceSummaryQuery?.data?.unresolved ?? 0} />
        <MetricCard title={t("analysisV11.flow.readPaths")} value={flowTraceSummaryQuery?.data?.readPaths ?? 0} />
        <MetricCard title={t("analysisV11.flow.writePaths")} value={flowTraceSummaryQuery?.data?.writePaths ?? 0} />
        <MetricCard title={t("analysisV11.flow.tables")} value={flowTraceSummaryQuery?.data?.affectedTables ?? 0} />
        <MetricCard
          title={t("analysisV11.flow.candidates")}
          value={flowTraceSummaryQuery?.data?.candidateTraceCount ?? 0}
        />
        <MetricCard
          title={t("analysisV11.flow.persisted")}
          value={flowTraceSummaryQuery?.data?.persistedTraceCount ?? 0}
        />
      </div>
      <FilterCard title={t("analysisV11.flow.filtersTitle")} description={t("analysisV11.flow.filtersDescription")}>
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            value={flowTraceSearch}
            onChange={event => {
              setFlowTraceSearch(event.target.value);
              setFlowTracePage(1);
            }}
            placeholder={t("analysisV11.flow.searchPlaceholder")}
          />
          <Input
            value={flowTraceForm}
            onChange={event => {
              setFlowTraceForm(event.target.value);
              setFlowTracePage(1);
            }}
            placeholder={t("analysisV11.flow.formPlaceholder")}
          />
          <Input
            value={flowTraceComponent}
            onChange={event => {
              setFlowTraceComponent(event.target.value);
              setFlowTracePage(1);
            }}
            placeholder={t("analysisV11.flow.componentPlaceholder")}
          />
          <Input
            value={flowTraceEvent}
            onChange={event => {
              setFlowTraceEvent(event.target.value);
              setFlowTracePage(1);
            }}
            placeholder={t("analysisV11.flow.eventPlaceholder")}
          />
          <Input
            value={flowTraceTable}
            onChange={event => {
              setFlowTraceTable(event.target.value);
              setFlowTracePage(1);
            }}
            placeholder={t("analysisV11.flow.tablePlaceholder")}
          />
          <Select
            value={flowTraceStatus}
            onValueChange={value => {
              setFlowTraceStatus(value);
              setFlowTracePage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("analysisV11.flow.statusPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("analysisV11.flow.allStatuses")}</SelectItem>
              <SelectItem value="complete">{t("analysisV11.flow.complete")}</SelectItem>
              <SelectItem value="partial">{t("analysisV11.flow.partial")}</SelectItem>
              <SelectItem value="unresolved">{t("analysisV11.flow.unresolved")}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={flowTraceOperation}
            onValueChange={value => {
              setFlowTraceOperation(value);
              setFlowTracePage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("analysisV11.flow.operationPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("analysisV11.flow.allOperations")}</SelectItem>
              <SelectItem value="read">{fieldOperationLabel("read")}</SelectItem>
              <SelectItem value="write">{fieldOperationLabel("write")}</SelectItem>
              <SelectItem value="calculate">{fieldOperationLabel("calculate")}</SelectItem>
              <SelectItem value="unknown">{fieldOperationLabel("unknown")}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={flowTraceConfidence}
            onValueChange={value => {
              setFlowTraceConfidence(value);
              setFlowTracePage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("analysisV11.flow.confidencePlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("analysisV11.flow.allConfidence")}</SelectItem>
              <SelectItem value="high">{confidenceLevelLabel("high")}</SelectItem>
              <SelectItem value="medium">{confidenceLevelLabel("medium")}</SelectItem>
              <SelectItem value="low">{confidenceLevelLabel("low")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3">
          <Button size="sm" variant="outline" onClick={resetFlowTraceFilters}>
            {t("analysisV11.flow.resetFilters")}
          </Button>
        </div>
      </FilterCard>
      {flowTracesQuery?.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("analysisV11.flow.tracesLoadFailedTitle")}</AlertTitle>
          <AlertDescription>{flowTracesQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}
      <PaginationControls
        total={flowTracesQuery?.data?.total ?? 0}
        page={flowTracesQuery?.data?.page ?? flowTracePage}
        pageCount={flowTracesQuery?.data?.pageCount ?? 0}
        onPrev={() => setFlowTracePage(value => Math.max(1, value - 1))}
        onNext={() => setFlowTracePage(value => value + 1)}
      />
      <div className="space-y-3">
        {flowTracesQuery?.isLoading && <p>載入流程中…</p>}
        {traces.length > 1 && (
          <label className="grid gap-1 text-sm font-medium">
            選擇流程
            <select
              className="min-w-0 rounded-md border bg-white p-2"
              value={selected.stableKey}
              onChange={e => setSelectedKey(e.target.value)}
            >
              {traces.map((trace, i) => (
                <option key={trace.stableKey} value={trace.stableKey}>
                  {i + 1} · {flowStatusLabel(trace.status)} · {trace.formName}.{trace.componentName} /{" "}
                  {trace.eventName ?? trace.handlerName} → {trace.affectedTables.join(", ")}
                </option>
              ))}
            </select>
          </label>
        )}
        {selected && (
          <Card key={String(inspectedRunId) + selected.stableKey}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>
                    {selected.componentClass}.{selected.componentName}
                  </CardTitle>
                  <CardDescription>
                    {selected.formName}
                    {selected.eventName ? ` / ${selected.eventName}` : ""} /{" "}
                    {selected.resolvedHandler ?? selected.handlerName ?? t("analysisV11.flow.dataBinding")}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Badge variant={selected.status === "unresolved" ? "destructive" : "outline"}>
                    {flowStatusLabel(selected.status)}
                  </Badge>
                  <Badge variant="secondary">{confidenceLevelLabel(selected.confidence)}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                {selected.affectedTables.map(table => (
                  <Badge key={table} variant="outline">
                    {table}
                  </Badge>
                ))}
                {selected.affectedFields.map(field => (
                  <Badge key={`${field.table}.${field.field}.${field.operation}`} variant="secondary">
                    {field.table}.{field.field} {fieldOperationLabel(field.operation)}
                  </Badge>
                ))}
              </div>
              <p className="text-slate-600">
                {t("analysisV11.flow.operations", {
                  value:
                    Array.from(
                      new Set(selected.affectedFields.map(field => fieldOperationLabel(field.operation)))
                    ).join(", ") || t("analysisV11.buildDoctor.none"),
                })}
              </p>
              {selected.steps.find(step => step.filePath) ? (
                <p className="text-slate-500">
                  {t("analysisV11.flow.source", {
                    value: `${selected.steps.find(step => step.filePath)?.filePath ?? ""}${selected.steps.find(step => step.filePath)?.lineNumber ? `:${selected.steps.find(step => step.filePath)?.lineNumber}` : ""}`,
                  })}
                </p>
              ) : null}
              {selected.warnings.length > 0 ? (
                <Alert variant="warning">
                  <AlertTriangle className="size-4" />
                  <AlertTitle>{t("analysisV11.flow.warningTitle")}</AlertTitle>
                  <AlertDescription>{selected.warnings.join(" ")}</AlertDescription>
                </Alert>
              ) : null}
              {selected.truncated ? (
                <Alert variant="warning">
                  <AlertTriangle className="size-4" />
                  <AlertTitle>{t("analysisV11.flow.traceTruncatedTitle")}</AlertTitle>
                  <AlertDescription>{t("analysisV11.flow.traceTruncatedDescription")}</AlertDescription>
                </Alert>
              ) : null}
              <div className="space-y-2">
                {(expandedFlowSteps[selected.stableKey] ? selected.steps : selected.steps.slice(0, 5)).map(step => (
                  <FlowNode key={step.id} step={step}>
                    <Badge variant="outline">{analysisEntityTypeLabel(step.type)}</Badge>
                    <span className="font-medium text-slate-950">{step.label}</span>
                    {step.operation ? <Badge variant="secondary">{fieldOperationLabel(step.operation)}</Badge> : null}
                    {step.filePath ? (
                      <span className="text-slate-500">
                        {step.filePath}
                        {step.lineNumber ? `:${step.lineNumber}` : ""}
                      </span>
                    ) : null}
                  </FlowNode>
                ))}
                {selected.steps.length > 5 ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setExpandedFlowSteps(current => ({
                        ...current,
                        [selected.stableKey]: !current[selected.stableKey],
                      }))
                    }
                  >
                    {expandedFlowSteps[selected.stableKey]
                      ? t("analysisV11.flow.collapse")
                      : t("analysisV11.flow.showAllSteps", { count: selected.steps.length })}
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        )}
        {!flowTracesQuery?.isLoading && !flowTracesQuery?.error && (flowTracesQuery?.data?.items.length ?? 0) === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-600">{t("analysisV11.flow.empty")}</CardContent>
          </Card>
        ) : null}
      </div>
    </TabsContent>
  );
}
