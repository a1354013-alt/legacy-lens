import { createContext, useContext, useState, type ReactNode } from "react";
import type { DelphiFlowStep } from "@shared/contracts";
import { ArrowDown } from "lucide-react";
import { confidenceLevelLabel } from "@/locales/uiLabels";
export type Destination = { runId?: number; path?: string | null; line?: number | null };
export const SourceContext = createContext<(target: Destination) => void>(() => {});
export const useOpenSource = () => useContext(SourceContext);
export function Evidence({ children, ...target }: Destination & { children: ReactNode }) {
  const open = useOpenSource();
  return target.path ? (
    <button type="button" className="text-left text-blue-700 hover:underline" onClick={() => open(target)}>
      {children}
    </button>
  ) : (
    <>{children}</>
  );
}
export function FlowNode({ step, children }: { step: DelphiFlowStep; children: ReactNode }) {
  const [selected, setSelected] = useState(false);
  return (
    <div className="group grid justify-items-center">
      <ArrowDown aria-hidden className="mb-2 size-4 text-slate-400 group-first:hidden" />
      <button
        aria-expanded={selected}
        onClick={() => setSelected(!selected)}
        className="flex w-full flex-wrap items-center justify-center gap-2 rounded-lg border border-l-4 border-l-blue-500 bg-white px-3 py-3 hover:bg-blue-50 aria-expanded:border-blue-500 aria-expanded:bg-blue-50 data-[operation=write]:border-l-orange-500"
        data-operation={step.operation}
      >
        {children}
      </button>
      {selected && (
        <div className="grid w-full gap-2 rounded-b-md bg-slate-100 p-3">
          <div>
            {step.confidence && confidenceLevelLabel(step.confidence)} ·{" "}
            {step.filePath ? (
              <Evidence path={step.filePath} line={step.lineNumber}>
                查看原始碼 ↗
              </Evidence>
            ) : (
              "此節點無來源位置"
            )}
          </div>
          {step.evidence && <pre className="whitespace-pre-wrap">{step.evidence}</pre>}
        </div>
      )}
    </div>
  );
}
