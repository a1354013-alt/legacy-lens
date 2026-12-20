import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Evidence } from "./Evidence";
import { toast } from "sonner";

const labels = { openai: "OpenAI GPT", gemini: "Google Gemini" };
export function AIAnalysis({ projectId, initialRun }: { projectId: number; initialRun?: number }) {
  const options = trpc.analysis.aiOptions.useQuery(undefined, { retry: false });
  const [page, setPage] = useState(1);
  const runs = trpc.analysis.listRuns.useQuery({ projectId, page, pageSize: 20 });
  const [selection, setSelection] = useState(initialRun);
  const [choice, setChoice] = useState<keyof typeof labels>();
  const [approval, setApproval] = useState("");
  const ai = trpc.analysis.aiAdvice.useMutation({ retry: false });
  const provider = choice && options.data?.includes(choice) ? choice : options.data?.[0];
  const items = runs.data?.items ?? [];
  const runId = selection ?? items[0]?.id;
  const scope = JSON.stringify([projectId, runId, provider]);
  const consent = scope === approval;
  const result =
    ai.data?.status === "ready" && ai.data.runId === runId && ai.data.provider === provider ? ai.data : null;
  function reset() {
    setApproval("");
    ai.reset();
  }
  const summary = result
    ? "分析 " +
      result.totals.files +
      " 個檔案、" +
      result.totals.symbols +
      " 個符號，發現 " +
      result.totals.risks +
      " 項風險，其中 " +
      result.totals.high +
      " 項為高風險或嚴重風險。"
    : "";
  async function copy() {
    if (!result) return;
    const text = [
      "AI 建議 · " + labels[result.provider] + " · #" + result.runNumber,
      summary,
      result.advice.summary,
      ...result.advice.actions.flatMap((action, i) => {
        const ref = result.references[i];
        return [
          ref.severity + " · " + ref.title + " · " + (ref.path ?? "無來源") + (ref.line ? ":" + ref.line : ""),
          ref.impact,
          action.recommendation + " (" + action.confidence + ")",
        ];
      }),
      ...result.advice.limitations,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("已複製 AI 分析");
    } catch {
      toast.error("無法使用剪貼簿，請手動複製。");
    }
  }
  return (
    <section className="space-y-4 rounded-xl border bg-white p-5 text-sm">
      <h2 className="text-lg font-semibold">AI 智慧分析</h2>
      <p className="text-slate-600">AI 協助排定改善順序。請依快照證據確認建議，原始靜態分析不會被修改。</p>
      {options.isLoading ? (
        "載入設定中…"
      ) : options.error ? (
        "無法取得 AI 設定。"
      ) : !options.data?.length ? (
        <p role="status">AI 未啟用或尚未設定模型。靜態分析仍可使用。</p>
      ) : (
        <fieldset disabled={ai.isPending} className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1">
              供應商
              <select
                value={provider}
                className="rounded border p-2"
                onChange={event => {
                  reset();
                  setChoice(event.target.value as keyof typeof labels);
                }}
              >
                {options.data.map(name => (
                  <option key={name} value={name}>
                    {labels[name]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              分析版本
              <select
                className="rounded border p-2"
                value={runId ?? ""}
                onChange={event => {
                  reset();
                  setSelection(Number(event.target.value));
                }}
              >
                {runId && !items.some(r => r.id === runId) && <option value={runId}>分析 ID {runId}</option>}
                {items.map(r => (
                  <option key={r.id} value={r.id}>
                    #{r.runNumber} · {r.createdAt.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
            {runs.data &&
              runs.data.pageCount > 1 &&
              [-1, 1].map(delta => (
                <Button
                  variant="outline"
                  key={delta}
                  disabled={page + delta < 1 || page + delta > runs.data!.pageCount}
                  onClick={() => {
                    reset();
                    setSelection(undefined);
                    setPage(page + delta);
                  }}
                >
                  {delta < 0 ? "上一頁" : "下一頁"}
                </Button>
              ))}
          </div>
          {runs.error ? (
            <p role="alert">無法載入分析版本。</p>
          ) : !runs.isLoading && !runId ? (
            <p>請先完成靜態分析。</p>
          ) : null}
          <label className="flex items-start gap-2 rounded-md bg-slate-50 p-3">
            <input
              className="mt-1"
              type="checkbox"
              checked={consent}
              disabled={!runId || runs.isLoading || !!runs.error}
              onChange={e => setApproval(e.target.checked ? scope : "")}
            />
            我同意本次將統計數量、風險分類、嚴重度、流程狀態、信心及匿名證據編號傳給 {provider && labels[provider]}
            ，可能產生費用。不傳送原始碼、SQL、專案名稱或檔案路徑。
          </label>
          <Button
            disabled={!consent || !provider || !runId || runs.isLoading || !!runs.error || ai.isPending}
            onClick={() => {
              if (!provider || !runId || !consent) return;
              setApproval("");
              ai.mutate({ projectId, runId, provider, consent: true });
            }}
          >
            {ai.isPending ? "分析中…" : "產生 AI 分析"}
          </Button>
        </fieldset>
      )}
      {ai.error && (
        <p role="alert" className="text-red-700">
          {ai.error.message} 靜態分析仍可使用。
        </p>
      )}
      {ai.data?.status === "disabled" && <p>此供應商已停用。</p>}
      {result && (
        <article className="space-y-3 border-t pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">
              AI 專案摘要 · #{result.runNumber} · {labels[result.provider]}
            </h3>
            <Button variant="outline" onClick={copy}>
              複製分析
            </Button>
          </div>
          <p>
            {summary} {result.advice.summary}
          </p>
          {result.advice.limitations.map(x => (
            <p className="text-amber-800" key={x}>
              {x}
            </p>
          ))}
          <h3 className="font-semibold">風險解讀與現代化優先順序</h3>
          {!result.advice.actions.length && <p>此快照沒有可排序的證據。</p>}
          <ol className="divide-y">
            {result.advice.actions.map((action, i) => {
              const ref = result.references[i];
              return (
                <li key={ref.id} className="space-y-2 py-3">
                  <p className="font-medium">
                    靜態證據 · {ref.severity} · {ref.title}
                  </p>
                  <Evidence runId={result.runId} path={ref.path} line={ref.line}>
                    {ref.path ?? "無來源位置"}
                    {ref.line ? ":" + ref.line : ""}
                  </Evidence>
                  <p>{ref.impact}</p>
                  <p className="rounded bg-blue-50 p-3 text-blue-950">
                    AI 建議 · {action.recommendation} · 信心 {action.confidence}
                  </p>
                </li>
              );
            })}
          </ol>
        </article>
      )}
    </section>
  );
}
