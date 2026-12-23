import { z } from "zod";
import type { AnalysisRunDetail } from "../../shared/contracts";

export const aiAdviceSchema = z
  .object({
    version: z.literal(1),
    summary: z.string().trim().min(1).max(1200),
    actions: z
      .array(
        z
          .object({
            recommendation: z.string().trim().min(1).max(800),
            evidenceIds: z.array(z.string().max(64)).min(1).max(12),
            confidence: z.enum(["low", "medium", "high"]),
          })
          .strict()
      )
      .max(10),
    limitations: z.array(z.string().max(400)).max(10),
  })
  .strict();

export type AIAdvice = z.infer<typeof aiAdviceSchema>;

// Only include diagnostic metadata. Never pass raw files, SQL, snippets or user input.
export function buildAIContext(run: AnalysisRunDetail) {
  if (!run.snapshot) throw new Error("Missing analysis snapshot");
  const { risks, buildDoctor, flowTraces } = run.snapshot;
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  const metrics = run.snapshot.metrics;
  return {
    totals: {
      files: metrics?.fileCount,
      symbols: metrics?.symbolCount,
      dependencies: metrics?.dependencyCount,
      risks: risks.length,
      high: risks.filter(r => order[r.severity] < 2).length,
      flows: flowTraces.length,
      findings: buildDoctor.findings.length,
    },
    version: 1 as const,
    runId: run.id,
    warningCount: run.warningCount,
    evidence: [
      ...risks
        .map((risk, i) => ({ risk, i }))
        .sort((a, b) => order[a.risk.severity] - order[b.risk.severity])
        .slice(0, 20)
        .map(({ risk, i }) => ({
          id: "risk/" + i,
          category: risk.category,
          severity: risk.severity,
        })),
      ...buildDoctor.findings.slice(0, 20).map((finding, i) => ({
        id: "build/" + i,

        severity: finding.severity,
        confidence: finding.confidence,
      })),
      ...flowTraces.slice(0, 20).map((flow, i) => ({
        id: "flow/" + i,
        status: flow.status,
        confidence: flow.confidence,
        truncated: flow.truncated,
      })),
    ],
    truncated: [risks, buildDoctor.findings, flowTraces].some(list => list.length > 20),
  };
}

export interface AIProvider {
  readonly name: "openai" | "gemini";
  generate(context: ReturnType<typeof buildAIContext>, signal?: AbortSignal): Promise<unknown>;
}

export class AIService {
  constructor(private readonly provider?: AIProvider) {}

  async advise(run: AnalysisRunDetail, signal?: AbortSignal) {
    if (!this.provider) return { status: "disabled" } as const;
    const context = buildAIContext(run);
    const allowed = new Set(context.evidence.map(item => item.id));
    const advice = aiAdviceSchema.parse(await this.provider.generate(context, signal));
    if (advice.actions.some(action => action.evidenceIds.some(id => !allowed.has(id)))) {
      throw new Error("Unknown snapshot evidence");
    }
    const references = advice.actions.flatMap(action => action.evidenceIds.map(id => resolveEvidence(run, id)));
    return {
      status: "ready",
      runId: run.id,
      runNumber: run.runNumber,
      provider: this.provider.name,
      advice,
      references,
      totals: context.totals,
    } as const;
  }
}

const riskImpact = {
  magic_value: "常數分散可能讓規則更新不一致，需確認數值的業務涵義。",
  multiple_writes: "多次寫入可能留下部分更新，需核對交易與回滾邊界。",
  missing_condition: "缺少條件可能擴大處理範圍，需驗證輸入限制。",
  format_conversion: "格式轉換可能改變精度或日期涵義，需核對邊界值。",
  inconsistent_logic: "不同路徑可能產生不同結果，需比對相同輸入的預期輸出。",
  other: "需由維護者確認觸發條件、影響範圍與緩解方式。",
};
function resolveEvidence(run: AnalysisRunDetail, id: string) {
  const snapshot = run.snapshot!;
  const [type, index] = id.split("/");
  const i = Number(index);
  if (type === "risk") {
    const r = snapshot.risks[i];
    return {
      id,
      title: r.title,
      path: r.sourceFile,
      line: r.lineNumber,
      severity: r.severity,
      impact: riskImpact[r.category] ?? riskImpact.other,
    };
  }
  if (type === "build") {
    const b = snapshot.buildDoctor.findings[i];
    return {
      id,
      title: b.title,
      path: b.sourceFile,
      line: b.lineNumber,
      severity: b.severity,
      impact: b.description,
    };
  }
  const flow = snapshot.flowTraces[i];
  const step = flow.steps.find(x => x.filePath && x.lineNumber) ?? flow.steps.find(x => x.filePath);
  return {
    id,
    title: flow.formName + " · " + flow.componentName,
    path: step?.filePath,
    line: step?.lineNumber,
    severity: flow.status,
    impact: flow.warnings.join(" ") || "請核對此流程的實際執行路徑。",
  };
}
