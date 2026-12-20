import { useState, useMemo, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { AnalysisRunSnapshot } from "@shared/contracts";
import type { Destination } from "./Evidence";

export function collectEvidence(snapshot: AnalysisRunSnapshot, path: string) {
  const marks = new Map<number, Set<string>>();
  function add(file: string | undefined, line: number | undefined, text: string) {
    if (file?.replaceAll("\\", "/") !== path || !line || line < 1) return;
    const labels = marks.get(line) ?? new Set<string>();
    labels.add(text);
    marks.set(line, labels);
  }
  for (const x of snapshot.symbols) add(x.file, x.startLine, x.name);
  for (const x of snapshot.risks)
    add(x.sourceFile, x.lineNumber, [x.severity, x.title, x.codeSnippet].filter(Boolean).join(" · "));
  for (const x of snapshot.rules) add(x.sourceFile, x.lineNumber, x.name);
  for (const x of snapshot.fieldDependencies) add(x.file, x.line, x.table + "." + x.field + " " + (x.context ?? ""));
  for (const x of snapshot.buildDoctor.findings) add(x.sourceFile, x.lineNumber, x.title);
  for (const trace of snapshot.flowTraces)
    for (const x of trace.steps)
      add(x.filePath, x.lineNumber, x.label + " · " + x.confidence + " " + (x.evidence ?? ""));
  return marks;
}

function highlight(line: string) {
  if (line.length > 5000) return line;
  return line
    .split(
      /(\/\/.*|--.*|'[^']*'|"[^"]*"|\b(?:package|func|import|struct|type|defer|switch|case|range|go|nil|map|chan|break|continue|default|unit|uses|class|interface|implementation|procedure|function|begin|end|var|const|if|then|else|try|finally|except|while|do|for|return|public|private|object|select|from|where|insert|into|update|delete|join|set|as|and|or|null|true|false|\d+)\b)/gi
    )
    .map((token, i) =>
      i % 2 ? (
        <span
          key={i}
          className={
            /^(\/\/|--)/.test(token)
              ? "text-slate-400"
              : /^['"]/.test(token)
                ? "text-emerald-300"
                : /^\d/.test(token)
                  ? "text-amber-300"
                  : "text-sky-300"
          }
        >
          {token}
        </span>
      ) : (
        token
      )
    );
}

export function SourceViewer({
  projectId,
  runId,
  target,
  onCurrent,
}: {
  projectId: number;
  runId: number;
  target: Destination;
  onCurrent?: () => void;
}) {
  const run = trpc.analysis.getRun.useQuery({ projectId, runId });
  const [filter, setFilter] = useState("");
  const [chosen, setChosen] = useState(target.path?.replaceAll("\\", "/"));
  const snapshot = run.data?.snapshot;
  const files = snapshot?.sourceManifest ?? [];
  const path = chosen ?? files[0]?.path;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">原始碼 · {run.data ? "#" + run.data.runNumber : "ID " + runId}</h2>
        {onCurrent && (
          <Button variant="outline" size="sm" onClick={onCurrent}>
            返回目前版本
          </Button>
        )}
      </div>
      {!snapshot ? (
        <p>{run.error?.message ?? run.data?.snapshotWarning ?? (run.isLoading ? "載入中…" : "此分析沒有快照")}</p>
      ) : (
        <div className="grid overflow-hidden rounded-xl border bg-white lg:grid-cols-[14rem_minmax(0,1fr)]">
          <aside className="space-y-2 p-2">
            <Input placeholder="篩選路徑" value={filter} onChange={e => setFilter(e.target.value)} />
            <div className="max-h-48 overflow-auto lg:max-h-[62vh]">
              {files
                .filter(f => f.path.toLowerCase().includes(filter.toLowerCase()))
                .map(f => (
                  <button
                    key={f.path}
                    onClick={() => setChosen(f.path)}
                    aria-pressed={f.path === path}
                    className="block w-full rounded px-2 py-2 text-left font-mono text-xs hover:bg-slate-100 aria-pressed:bg-blue-100 aria-pressed:text-blue-800"
                  >
                    {f.path}
                  </button>
                ))}
            </div>
          </aside>
          {path ? (
            <Code
              key={path}
              projectId={projectId}
              runId={runId}
              path={path}
              snapshot={snapshot}
              start={path === target.path?.replaceAll("\\", "/") ? target.line || 1 : 1}
            />
          ) : (
            "沒有檔案"
          )}
        </div>
      )}
    </section>
  );
}

function Code({
  projectId,
  runId,
  path,
  snapshot,
  start,
}: {
  projectId: number;
  runId: number;
  path: string;
  snapshot: AnalysisRunSnapshot;
  start: number;
}) {
  const query = trpc.analysis.getSource.useQuery({ projectId, runId, path });
  const lines = useMemo(() => query.data?.split(/\r\n?|\n/) ?? [], [query.data]);
  const marks = useMemo(() => collectEvidence(snapshot, path), [snapshot, path]);
  const [line, setLine] = useState(start);
  const [input, setInput] = useState(String(start));
  const ref = useRef<HTMLDivElement>(null);
  const offset = Math.floor((line - 1) / 200) * 200;
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = Math.max(0, (line - offset - 5) * 24);
  }, [line, offset, lines]);
  function jump(n: number) {
    setLine(n);
    setInput(String(n));
  }
  return (
    <div className="min-w-0 bg-slate-950 text-slate-100">
      <form
        className="flex flex-wrap items-center gap-2 border-b border-slate-700 p-3 text-sm"
        onSubmit={e => {
          e.preventDefault();
          jump(Number(input));
        }}
      >
        <span className="mr-auto font-mono">{path}</span>
        {!!lines.length && (
          <>
            <input
              className="w-20 rounded bg-slate-800 px-2 py-1"
              type="number"
              aria-label="行號"
              min={1}
              max={lines.length}
              required
              value={input}
              onChange={e => setInput(e.target.value)}
            />{" "}
            / {lines.length}
            <button>跳轉</button>
            <button type="button" disabled={!offset} onClick={() => jump(offset - 199)}>
              上一頁
            </button>
            <button type="button" disabled={offset + 200 >= lines.length} onClick={() => jump(offset + 201)}>
              下一頁
            </button>
          </>
        )}
      </form>
      {query.isLoading ? (
        <p className="p-4">載入中…</p>
      ) : query.error ? (
        <p>{query.error.message}</p>
      ) : query.data == null ? (
        <p className="p-4 text-amber-300">無相符版本的原始碼。僅顯示此快照保存的證據。</p>
      ) : line > lines.length ? (
        <p>行號超出檔案範圍</p>
      ) : (
        <div ref={ref} className="max-h-[52vh] overflow-auto font-mono text-sm">
          {lines.slice(offset, offset + 200).map((text, i) => {
            const n = offset + i + 1;
            return (
              <div
                key={n}
                className={
                  "h-6 w-max min-w-full whitespace-pre leading-6 " + (n === line ? "bg-blue-950" : "hover:bg-slate-900")
                }
              >
                <button
                  className="mr-4 w-20 select-none border-r border-slate-700 pr-3 text-right text-slate-400"
                  onClick={() => jump(n)}
                >
                  {marks.has(n) && <span className="text-amber-400">● </span>}
                  {n}
                </button>
                {highlight(text)}
              </div>
            );
          })}
        </div>
      )}
      <div className="max-h-40 overflow-auto border-t border-slate-700 p-3 text-xs">
        <strong>快照證據 · {marks.size} 行</strong>
        {Array.from(marks)
          .sort(([a], [b]) => Number(b === line) - Number(a === line) || a - b)
          .map(([n, labels]) => (
            <button
              key={n}
              onClick={() => jump(n)}
              className={
                "block w-full whitespace-pre-wrap py-1 text-left hover:underline " +
                (n === line ? "text-amber-300" : "")
              }
            >
              L{n} · {Array.from(labels).join(" / ")}
            </button>
          ))}
      </div>
    </div>
  );
}
