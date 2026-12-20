import { useState, type ReactNode } from "react";
import {
  Sparkles,
  LayoutDashboard,
  Files,
  Workflow,
  Network,
  Stethoscope,
  ShieldAlert,
  ScrollText,
  History,
  FileText,
  Braces,
  Database,
  GitBranch,
  Table2,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { t } from "@/locales";
import type { useAnalysisResultModel } from "./useAnalysisResultModel";
import { SourceContext, type Destination } from "./Evidence";
import { AIAnalysis } from "./AIAnalysis";
import { SourceViewer } from "./SourceViewer";

export type PanelProps = { model: ReturnType<typeof useAnalysisResultModel>; projectId: number };
const groups = [
  [
    "工作區",
    [
      ["overview", LayoutDashboard, t("analysis.tabs.overview")],
      ["source", Files, "原始碼"],
      ["flow", Workflow, t("analysisV11.tabs.flow")],
      ["ai", Sparkles, "AI 智慧分析"],
      ["impact", Network, t("analysis.tabs.impact")],
    ],
  ],
  [
    "診斷與規則",
    [
      ["buildDoctor", Stethoscope, t("analysisV11.tabs.buildDoctor")],
      ["risks", ShieldAlert, t("analysis.tabs.risks")],
      ["rules", ScrollText, t("analysis.tabs.rules")],
    ],
  ],
  [
    "程式結構",
    [
      ["symbols", Braces, t("analysis.tabs.symbols")],
      ["fields", Database, t("analysis.tabs.fields")],
      ["dependencies", GitBranch, t("analysis.tabs.dependencies")],
      ["fieldDependencies", Table2, t("analysis.tabs.fieldDependencies")],
    ],
  ],
  [
    "交付",
    [
      ["history", History, t("analysisV11.tabs.history")],
      ["documents", FileText, t("analysis.tabs.documents")],
    ],
  ],
] as const;

export function Workspace({ model, projectId, children }: PanelProps & { children: ReactNode }) {
  const { activeTab, setActiveTab, inspectedRunId, snapshot } = model;
  const [visitedAI, setVisitedAI] = useState(activeTab === "ai");
  const [destination, setDestination] = useState<Destination>({});
  const current = snapshot?.report?.id;
  const scoped = activeTab === "flow" || activeTab === "buildDoctor";
  const runId = scoped ? (inspectedRunId ?? current) : current;
  function navigate(tab: string) {
    if (tab === "ai") setVisitedAI(true);
    if (tab === "source")
      setDestination({ runId: scoped ? runId : activeTab === "history" ? (inspectedRunId ?? current) : current });
    setActiveTab(tab);
  }
  return (
    <SourceContext.Provider
      value={target => {
        setDestination({ runId, ...target });
        setActiveTab("source");
      }}
    >
      <Tabs
        orientation="vertical"
        activationMode="manual"
        value={activeTab}
        onValueChange={navigate}
        className="grid items-start gap-5 md:grid-cols-[14rem_minmax(0,1fr)]"
      >
        <TabsList
          aria-label="分析工作區"
          className="grid h-auto w-full grid-cols-2 items-start gap-3 rounded-xl bg-slate-950 p-3 md:sticky md:top-3 md:max-h-[96vh] md:grid-cols-1 md:overflow-auto"
        >
          {groups.map(([title, links]) => (
            <div key={title} className="grid min-w-0 gap-1">
              <div className="px-2 py-1 text-xs font-semibold tracking-widest text-slate-400">{title}</div>
              {links.map(([key, Icon, label]) => (
                <TabsTrigger
                  className="h-auto justify-start whitespace-normal py-2 text-left text-slate-200 hover:bg-slate-800 data-[state=active]:bg-blue-600 data-[state=active]:text-white"
                  key={key}
                  value={key}
                >
                  <Icon />
                  {label}
                </TabsTrigger>
              ))}
            </div>
          ))}
        </TabsList>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <TabsContent value="ai" forceMount className="data-[state=inactive]:hidden">
            {(visitedAI || activeTab === "ai") && (
              <AIAnalysis projectId={projectId} initialRun={inspectedRunId ?? current} />
            )}
          </TabsContent>
          <TabsContent value="source">
            {activeTab === "source" &&
              (destination.runId ? (
                <SourceViewer
                  key={destination.runId}
                  projectId={projectId}
                  target={destination}
                  runId={destination.runId}
                  onCurrent={
                    destination.runId !== current && current ? () => setDestination({ runId: current }) : undefined
                  }
                />
              ) : (
                "請先完成分析以建立原始碼快照。"
              ))}
          </TabsContent>
          {children}
        </div>
      </Tabs>
    </SourceContext.Provider>
  );
}
