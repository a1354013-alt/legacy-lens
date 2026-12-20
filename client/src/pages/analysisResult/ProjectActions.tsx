import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shouldPollProjectStatus } from "../analysisResultModel";
import type { PanelProps } from "./Workspace";

export function ProjectActions({ model }: Pick<PanelProps, "model">) {
  const { project, canRunAnalysis, triggerAnalysisMutation, handleRunAnalysis, handleReimport, report, viewState } =
    model;
  const [show, setShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  if (!project) return null;
  const job = project.latestJob;
  const failed = job?.status === "failed";
  const busy =
    sending ||
    triggerAnalysisMutation.isPending ||
    shouldPollProjectStatus(project.status, project.analysisStatus, job);
  return (
    <>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => setShow(!show)} aria-expanded={show}>
        {failed && job.type !== "analyze" ? "重試匯入" : "重新匯入"}
      </Button>
      {canRunAnalysis && (report || viewState === "failed") && !(failed && job.type !== "analyze") && (
        <Button size="sm" disabled={busy} onClick={() => void handleRunAnalysis()}>
          {failed || viewState === "failed" ? "重試分析" : "重新分析"}
        </Button>
      )}
      {show && (
        <form
          className="flex w-full flex-wrap items-center gap-3 rounded-md border bg-white p-3 text-sm"
          onSubmit={async event => {
            event.preventDefault();
            if (busy) return;
            const body = new FormData(event.currentTarget);
            setError("");
            setSending(true);
            try {
              await handleReimport(body);
              setShow(false);
            } catch (e) {
              setError(e instanceof Error ? e.message : "匯入失敗");
            } finally {
              setSending(false);
            }
          }}
        >
          <p className="w-full">匯入成功會取代目前檔案，保留歷史分析。系統會自動排入分析，完成後可到版本歷史比較。</p>
          {project.sourceType === "git" ? (
            <Input name="gitUrl" aria-label="Git URL" required defaultValue={project.sourceUrl ?? ""} />
          ) : (
            <Input aria-label="ZIP" name="file" type="file" required accept=".zip" />
          )}
          <Button disabled={busy} size="sm">
            {sending ? "送出中…" : "確認重新匯入"}
          </Button>
          {error && (
            <span role="alert" className="text-red-700">
              {error}
            </span>
          )}
        </form>
      )}
    </>
  );
}
