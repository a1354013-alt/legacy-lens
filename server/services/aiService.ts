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
  return {
    version: 1 as const,
    runId: run.id,
    warningCount: run.warningCount,
    evidence: [
      ...risks.slice(0, 20).map((risk, i) => ({
        id: "risk/" + i,
        category: risk.category,
        severity: risk.severity,
      })),
      ...buildDoctor.findings.slice(0, 20).map((finding, i) => ({
        id: "build/" + i,
        code: finding.code.slice(0, 80),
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
    return { status: "ready", runId: run.id, provider: this.provider.name, advice } as const;
  }
}
