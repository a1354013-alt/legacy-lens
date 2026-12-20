import { useState } from "react";
import type { ImpactAnalysisResult, ImpactTargetType } from "@shared/contracts";
import { t } from "@/locales";
import { Input } from "@/components/ui/input";
import { Evidence } from "@/pages/analysisResult/Evidence";
import { buildImpactSections } from "./impactAnalysisSections";

const types: Record<string, ImpactTargetType> = {
  files: "file",
  symbols: "symbol",
  rules: "rule",
  risks: "risk",
  tables: "sql_table",
  fields: "sql_field",
};
export type ImpactPoint = { target: string; type: ImpactTargetType };

export function ImpactGraph({
  result,
  follow,
}: {
  result: ImpactAnalysisResult;
  follow: (point: ImpactPoint) => void;
}) {
  const [filter, setFilter] = useState("");
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState("");
  const sections = buildImpactSections(result, Number.MAX_SAFE_INTEGER);
  const match = (value: string) => value.toLowerCase().includes(filter.trim().toLowerCase());
  const visible = sections
    .filter(s => !kind || s.id === kind)
    .map(s => ({ ...s, items: s.items.filter(x => match([x.label, x.meta].join(" "))) }))
    .filter(s => s.items.length);
  const chains = result.dependencyChains.filter(
    chain =>
      (!selected || chain.includes(selected)) &&
      chain.some(match) &&
      (!kind || chain.some(node => visible.some(s => s.items.some(x => x.label === node))))
  );
  function node(target: string, type: ImpactTargetType) {
    return (
      <button
        aria-pressed={target === selected}
        className="rounded-md border bg-white px-3 py-2 text-left font-mono text-xs shadow-sm hover:border-blue-400 aria-pressed:border-blue-600 aria-pressed:bg-blue-50"
        onClick={() => setSelected(selected === target ? "" : target)}
        onDoubleClick={() => follow({ target, type })}
      >
        {target}
      </button>
    );
  }
  return (
    <section className="rounded-xl border bg-white p-4 text-sm">
      <div className="flex flex-wrap gap-2">
        <Input
          className="max-w-xs"
          placeholder="篩選相依節點或路徑"
          value={filter}
          onChange={e => {
            setFilter(e.target.value);
            setSelected("");
          }}
        />
        <select
          className="rounded-md border px-2"
          aria-label="節點類型"
          value={kind}
          onChange={e => {
            setKind(e.target.value);
            setSelected("");
          }}
        >
          <option value="">所有類型</option>
          {sections.map(s => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        {selected && (
          <button className="text-blue-700" onClick={() => setSelected("")}>
            清除路徑焦點 · {selected}
          </button>
        )}
      </div>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 font-semibold">{t("impact.affectedTree")}</h3>
          <span className="inline-block rounded-md bg-slate-900 px-3 py-2 text-white">{result.target}</span>
          <div className="ml-4 border-l-2 border-slate-200">
            {!visible.length && <p className="p-3">{t("impact.noDirectImpacts")}</p>}
            {visible.map(section => (
              <details key={section.id} open className="py-2">
                <summary className="cursor-pointer font-medium text-slate-600">
                  ── {section.title} · {section.items.length}
                </summary>
                <div className="ml-5 max-h-72 overflow-auto border-l pl-3">
                  {section.items.map((item, i) => (
                    <div className="flex flex-wrap items-center gap-2 py-1" key={item.key + i}>
                      {node(item.label, types[section.id])}
                      <button
                        className="text-xs text-blue-700"
                        onClick={() => follow({ target: item.label, type: types[section.id] })}
                      >
                        追蹤 →
                      </button>
                      {section.id === "files" && <Evidence path={item.label}>原始碼 ↗</Evidence>}
                      {item.meta && <span className="text-xs text-slate-500">{item.meta}</span>}
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 p-3">
          <h3 className="mb-3 font-semibold">
            {t("impact.dependencyChains")} · {chains.length}
          </h3>
          <p className="mb-3 text-xs text-slate-600">點選節點聚焦相關路徑，按追蹤可繼續分析。</p>
          {!chains.length && t("impact.noDependencyChains")}
          <div className="max-h-[60vh] space-y-3 overflow-auto">
            {chains.map((chain, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                {chain.map((step, j) => (
                  <span key={j} className="flex items-center gap-2">
                    {j > 0 && "→"}
                    {node(step, "auto")}
                  </span>
                ))}
              </div>
            ))}
          </div>
          {selected && (
            <button className="mt-3 text-blue-700" onClick={() => follow({ target: selected, type: "auto" })}>
              追蹤 {selected} →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
