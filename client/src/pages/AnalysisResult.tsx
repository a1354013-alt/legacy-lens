import { ImpactAnalysisPanel } from "@/components/ImpactAnalysisPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import {
  analysisStatusLabel,
  localizeProjectJobErrorMessage,
  projectJobStatusLabel,
  projectJobTypeLabel,
  projectStatusLabel,
  sourceTypeLabel,
} from "@/locales/uiLabels";
import { AlertTriangle, ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { BuildDoctor } from "./analysisResult/BuildDoctor";
import { ReportActions } from "./analysisResult/components";
import { Documents } from "./analysisResult/Documents";
import { Findings } from "./analysisResult/Findings";
import { Flow } from "./analysisResult/Flow";
import { History } from "./analysisResult/History";
import { Overview } from "./analysisResult/Overview";
import { ProjectActions } from "./analysisResult/ProjectActions";
import { useAnalysisResultModel } from "./analysisResult/useAnalysisResultModel";
import { Workspace } from "./analysisResult/Workspace";
export { renderDocumentPreview } from "./analysisResult/Documents";
export default function AnalysisResult() {
  const [, params] = useRoute("/projects/:id/analysis");
  const projectId = params?.id ? Number(params.id) : Number.NaN;
  return <Result key={projectId} projectId={projectId} />;
}
function Result({ projectId }: { projectId: number }) {
  const [, setLocation] = useLocation();
  const model = useAnalysisResultModel(projectId);
  const {
    isReportDownloading,
    projectQuery,
    snapshotQuery,
    triggerAnalysisMutation,
    isLoading,
    project,
    snapshot,
    report,
    analysisStatus,
    viewState,
    showPreviousAnalysisFailureBanner,
    canRunAnalysis,
    canDownloadReport,
    handleRunAnalysis,
    handleDownloadReport,
  } = model;

  if (!Number.isFinite(projectId)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-6">
        <Alert variant="destructive">
          <AlertTitle>{t("analysis.invalidProjectTitle")}</AlertTitle>
          <AlertDescription>{t("analysis.invalidProjectDescription")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Loader2 className="size-10 animate-spin text-slate-600" aria-label="analysis-loading" />
      </div>
    );
  }

  if (projectQuery.error || !project) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-6">
        <Alert variant="destructive">
          <AlertTitle>{t("analysis.loadFailedTitle")}</AlertTitle>
          <AlertDescription>{projectQuery.error?.message ?? t("analysis.loadFailedDescription")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const activeJob = project.latestJob?.status === "queued" || project.latestJob?.status === "running";
  const isPartialWarning =
    report?.status === "completed_with_warnings" ||
    report?.status === "partial" ||
    project.errorMessage === "Analysis completed with warnings." ||
    report?.errorMessage === "Analysis completed with warnings.";
  const partialReasonText =
    snapshot?.partialReasons.length && snapshot.partialReasons.length > 0
      ? snapshot.partialReasons.join("、")
      : "分析已完成，但部分報告因資料量過大或檔案格式限制被截斷。你仍可查看已產生的符號、相依、風險與規則。";

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => setLocation("/")}>
              <ArrowLeft className="mr-2 size-4" />
              {t("analysis.backHome")}
            </Button>
            <div>
              <h1 className="text-2xl font-semibold text-slate-950">{project.name}</h1>
              <p className="text-sm text-slate-600">{t("analysis.pageDescription")}</p>
            </div>
          </div>
          <ReportActions
            isRefreshing={projectQuery.isFetching || snapshotQuery.isFetching}
            isDownloading={isReportDownloading}
            canDownload={canDownloadReport}
            isRunning={activeJob || viewState === "running"}
            onRefresh={() => void Promise.all([projectQuery.refetch(), snapshotQuery.refetch()])}
            onDownload={() => void handleDownloadReport()}
          />
        </div>
      </header>

      <main className="mx-auto flex max-w-[1520px] flex-col gap-4 px-4 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={project.status === "failed" ? "destructive" : "secondary"}>
            {t("analysis.projectStatus")}：{projectStatusLabel(project.status)}
          </Badge>
          <Badge
            variant={
              viewState === "failed"
                ? "destructive"
                : report?.status === "completed" ||
                    report?.status === "completed_with_warnings" ||
                    report?.status === "partial"
                  ? "default"
                  : "secondary"
            }
          >
            {t("analysis.analysisStatus")}：{analysisStatusLabel(analysisStatus)}
          </Badge>
          <Badge variant="outline">
            {t("analysis.language")}：{project.language.toUpperCase()}
          </Badge>
          <Badge variant="outline">
            {t("analysis.source")}：{sourceTypeLabel(project.sourceType)}
          </Badge>
          {project.latestJob ? (
            <Badge variant="outline">
              {t("analysis.currentJob")}：{projectJobTypeLabel(project.latestJob.type)} /{" "}
              {projectJobStatusLabel(project.latestJob.status)} / {project.latestJob.progress}%
            </Badge>
          ) : null}
          <ProjectActions model={model} />
        </div>
        <Alert>
          <AlertTitle>{t("analysis.heuristicTitle")}</AlertTitle>
          <AlertDescription>{t("analysis.heuristicDescription")}</AlertDescription>
        </Alert>
        {showPreviousAnalysisFailureBanner ? (
          <Alert>
            <ShieldAlert className="size-4" />
            <AlertTitle>{t("analysis.previousFailureTitle")}</AlertTitle>
            <AlertDescription>{t("analysis.previousFailureDescription")}</AlertDescription>
          </Alert>
        ) : null}
        {isPartialWarning ? (
          <Alert variant="warning">
            <AlertTriangle className="size-4" />
            <AlertTitle>分析完成但有警告</AlertTitle>
            <AlertDescription>
              分析已完成，但部分報告因資料量過大或檔案格式限制被截斷。你仍可查看已產生的符號、相依、風險與規則。
              <span className="mt-2 block text-slate-700">原因摘要：{partialReasonText}</span>
            </AlertDescription>
          </Alert>
        ) : project.errorMessage ? (
          <Alert variant="destructive">
            <AlertTitle>{t("analysis.projectErrorTitle")}</AlertTitle>
            <AlertDescription>{project.errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        {project.latestJob?.status === "failed" && project.latestJob.errorMessage ? (
          <Alert variant="destructive">
            <AlertTitle>{t("analysis.latestJobErrorTitle")}</AlertTitle>
            <AlertDescription>
              {localizeProjectJobErrorMessage(project.latestJob.type, project.latestJob.errorMessage)}
            </AlertDescription>
          </Alert>
        ) : null}
        {(activeJob || viewState === "queued" || viewState === "running") && project.latestJob ? (
          <Card data-testid="analysis-running">
            <CardHeader>
              <CardTitle>
                {project.latestJob.status === "queued" || viewState === "queued"
                  ? t("analysis.queuedTitle")
                  : t("analysis.runningTitle")}
              </CardTitle>
              <CardDescription>{t("analysis.runningDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>
                {t("analysis.jobType")}：{projectJobTypeLabel(project.latestJob.type)}
              </p>
              <p>
                {t("analysis.jobStatus")}：{projectJobStatusLabel(project.latestJob.status)}
              </p>
              <p>
                {t("analysis.progress")}：{project.latestJob.progress}%
              </p>
            </CardContent>
          </Card>
        ) : null}
        {!report && viewState === "idle" ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("analysis.noReportTitle")}</CardTitle>
              <CardDescription>{t("analysis.noReportDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              {canRunAnalysis ? (
                <Button onClick={() => void handleRunAnalysis()} disabled={triggerAnalysisMutation.isPending}>
                  {triggerAnalysisMutation.isPending ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <ShieldAlert className="mr-2 size-4" />
                  )}
                  {t("analysis.startAnalysis")}
                </Button>
              ) : (
                <p className="text-sm text-slate-600">{t("analysis.waitImport")}</p>
              )}
            </CardContent>
          </Card>
        ) : null}
        <Workspace model={model} projectId={projectId}>
          <Overview model={model} projectId={projectId} />
          <History model={model} projectId={projectId} />
          <BuildDoctor model={model} projectId={projectId} />
          <Flow model={model} projectId={projectId} />
          <Findings model={model} projectId={projectId} />
          <Documents model={model} projectId={projectId} />
          <TabsContent value="impact">
            <ImpactAnalysisPanel projectId={projectId} />
          </TabsContent>
        </Workspace>{" "}
      </main>
    </div>
  );
}
