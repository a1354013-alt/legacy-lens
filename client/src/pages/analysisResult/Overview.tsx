import { Alert,AlertDescription,AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import {
analysisStatusLabel,
projectStatusLabel,
riskSeverityLabel,
symbolKindLabel
} from "@/locales/uiLabels";
import { AlertTriangle } from "lucide-react";
import {
FileTable,
ProjectSummaryCard,
WarningSummaryCard
} from "./components";
import { analysisResultCopy } from "./copy";
import { MetricCard } from "./PanelParts";
import type { PanelProps } from "./Workspace";
 export function Overview({model}:PanelProps){const {project,snapshot,metrics,analysisStatus,importWarnings}=model;if(!project)return null;
return (          <TabsContent value="overview" className="space-y-4">
        <div className="grid rounded-lg border bg-white py-1 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title={t("analysis.metrics.files")} value={metrics?.fileCount ?? snapshot?.totals.files ?? 0} />
          <MetricCard title={t("analysis.metrics.symbols")} value={metrics?.symbolCount ?? snapshot?.totals.symbols ?? 0} />
          <MetricCard title={t("analysis.metrics.risks")} value={metrics?.riskCount ?? snapshot?.totals.risks ?? 0} emphasis={(metrics?.riskCount ?? snapshot?.totals.risks ?? 0) > 0 ? "danger" : "default"} />
          <MetricCard title={t("analysis.metrics.rules")} value={metrics?.ruleCount ?? snapshot?.totals.rules ?? 0} />
        </div>

            <ProjectSummaryCard
              rows={[
                { label: t("analysis.projectStatus"), value: projectStatusLabel(project.status) },
                { label: t("analysis.analysisStatus"), value: analysisStatusLabel(analysisStatus) },
                { label: t("analysis.summary.eligibleFiles"), value: String(metrics?.eligibleFileCount ?? 0) },
                { label: t("analysis.summary.analyzedFiles"), value: String(metrics?.analyzedFileCount ?? 0) },
                { label: t("analysis.summary.skippedFiles"), value: String(metrics?.skippedFileCount ?? 0) },
                { label: t("analysis.summary.fieldDependencies"), value: String(metrics?.fieldDependencyCount ?? snapshot?.totals.fieldDependencies ?? 0) },
              ]}
            />

            <WarningSummaryCard items={snapshot?.warningSummary ?? []} />
            <ImportWarningsCard items={importWarnings} />
            <AnalysisConfidenceCard confidence={metrics?.confidence} />

            <div className="grid gap-4 lg:grid-cols-3">
              <SimpleListCard
                title={t("analysis.summary.topSymbols")}
                items={(snapshot?.topSymbols ?? []).map((item) => `${item.name} (${symbolKindLabel(item.type)})${item.filePath ? ` - ${item.filePath}` : ""}`)}
                emptyText={t("analysis.summary.noSymbols")}
              />
              <SimpleListCard
                title={analysisResultCopy.summary.topRiskTypes}
                items={(snapshot?.topRiskGroups ?? []).slice(0, 10).map((item) => `[${riskSeverityLabel(item.severity)}] ${item.title} (${item.occurrenceCount})`)}
                emptyText={t("analysis.summary.noRisks")}
              />
              <SimpleListCard
                title={analysisResultCopy.summary.topRuleTypes}
                items={(snapshot?.topRuleGroups ?? []).slice(0, 10).map((item) => `${item.title} (${item.occurrenceCount})`)}
                emptyText={t("analysis.summary.noRules")}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SimpleListCard
                title={analysisResultCopy.summary.topAffectedFiles}
                items={(snapshot?.topAffectedFiles ?? []).map((item) => `${item.filePath} (${item.totalCount})`)}
                emptyText={analysisResultCopy.summary.noAffectedFiles}
              />
              <SimpleListCard
                title={analysisResultCopy.summary.dependencySummaryTitle}
                items={
                  snapshot
                    ? [
                        `內部相依：${snapshot.dependencySummary.internalCount}`,
                        `外部相依：${snapshot.dependencySummary.externalCount}`,
                        `未解析相依：${snapshot.dependencySummary.unresolvedCount}`,
                        `Delphi 標準函式庫：${snapshot.dependencySummary.standardLibraryCount}`,
                      ]
                    : []
                }
                emptyText={analysisResultCopy.summary.noDependencySummary}
              />
            </div>

            <FileTable rows={snapshot?.fieldTables ?? []} />
          </TabsContent>
);}
function ImportWarningsCard({
  items,
}: {
  items: Array<{ code: string; message: string; filePath?: string }>;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("analysis.summary.importWarningsTitle")}</CardTitle>
        <CardDescription>{t("analysis.summary.importWarningsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {items.map((warning, index) => (
          <div key={`${warning.code}:${warning.filePath ?? index}`} className="rounded-lg border px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{warning.code}</Badge>
              {warning.filePath ? <span className="font-medium text-slate-950">{warning.filePath}</span> : null}
            </div>
            <p className="mt-2 text-slate-700">{warning.message}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AnalysisConfidenceCard({
  confidence,
}: {
  confidence?: {
    score: number;
    level: "high" | "medium" | "low";
    breakdown: Array<{ label: string; impact: number; reason: string }>;
  };
}) {
  if (!confidence) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{analysisResultCopy.summary.confidenceTitle}</CardTitle>
          <CardDescription>{analysisResultCopy.summary.confidenceDescription}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">{analysisResultCopy.summary.confidenceUnavailable}</CardContent>
      </Card>
    );
  }

  const penalties = confidence.breakdown.filter((item) => item.impact < 0).slice(0, 6);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{analysisResultCopy.summary.confidenceTitle}</CardTitle>
            <CardDescription>{analysisResultCopy.summary.confidenceDescription}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-semibold text-slate-950">{confidence.score}/100</span>
            <Badge variant={confidence.level === "low" ? "destructive" : confidence.level === "medium" ? "secondary" : "default"}>
              {confidence.level}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {confidence.score < 60 ? (
          <Alert variant="warning">
            <AlertTriangle className="size-4" />
            <AlertTitle>{analysisResultCopy.summary.lowConfidenceTitle}</AlertTitle>
            <AlertDescription>{analysisResultCopy.summary.lowConfidenceDescription}</AlertDescription>
          </Alert>
        ) : null}
        {penalties.length === 0 ? (
          <p className="text-slate-600">{analysisResultCopy.summary.noMajorPenalties}</p>
        ) : (
          <div className="space-y-2">
            {penalties.map((item) => (
              <div key={`${item.label}:${item.reason}`} className="rounded-lg border px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-slate-950">{item.label}</span>
                  <Badge variant="outline">{item.impact}</Badge>
                </div>
                <p className="mt-1 text-slate-600">{item.reason}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SimpleListCard({ title, items, emptyText }: { title: string; items: string[]; emptyText: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {items.length ? items.map((item) => <div key={item} className="rounded-lg border px-3 py-2">{item}</div>) : <p className="text-slate-500">{emptyText}</p>}
      </CardContent>
    </Card>
  );
}

