import { t } from "@/locales";
import type { PanelProps } from "./Workspace";
export function runLabels({ analysisRunsQuery, snapshot }: PanelProps["model"]) {
  const runs = analysisRunsQuery?.data?.items ?? [];
  const findRun = (runId: number | null) => (runId ? runs.find(item => item.id === runId) : undefined);
  const getRunNumberLabel = (runId: number | null) => {
    if (!runId) {
      return snapshot?.report?.runNumber
        ? t("analysisV11.runSource.currentRunNumber", { runNumber: snapshot.report.runNumber })
        : t("analysisV11.runSource.currentRun");
    }
    const run = findRun(runId);
    return run
      ? t("analysisV11.runSource.historicalRunNumber", { runNumber: run.runNumber })
      : t("analysisV11.runSource.historicalRunId", { runId });
  };
  return { runs, getRunNumberLabel };
}
