import { z } from "zod";
import { setTimeout as delay } from "node:timers/promises";
import { logger } from "../_core/logger";
import type { AIProvider, buildAIContext } from "./aiService";

type Context = ReturnType<typeof buildAIContext>;
export const names = ["openai", "gemini"] as const;
type Name = (typeof names)[number];
const bounded = (fallback: number, min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).catch(fallback);
export function aiConfig(env: NodeJS.ProcessEnv = process.env) {
  const enabled = env.AI_ENABLED === "true";
  const provider = env.AI_PROVIDER ?? "both";
  return names.flatMap(name => {
    const prefix = name.toUpperCase();
    const key = env[prefix + "_API_KEY"]?.trim();
    const model = env[prefix + "_MODEL"]?.trim();
    if (
      !enabled ||
      (provider !== "both" && provider !== name) ||
      !key ||
      !model ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(model)
    )
      return [];
    return [
      {
        name,
        key,
        model,
        timeout: bounded(30000, 1000, 90000).parse(env.AI_TIMEOUT_MS),
        retries: bounded(1, 0, 2).parse(env.AI_MAX_RETRIES),
        input: bounded(12000, 512, 50000).parse(env.AI_MAX_INPUT_TOKENS),
        output: bounded(1800, 128, 8192).parse(env.AI_MAX_OUTPUT_TOKENS),
      },
    ];
  });
}
type Config = ReturnType<typeof aiConfig>[number];
const strategy = {
  regression: "先建立特徵測試，記錄目前輸入、輸出及邊界案例，再逐段替換實作。",
  isolate: "在現有行為外建立介面，將變更隔離在單一模組並保留回退方式。",
  validation: "集中輸入檢查與格式轉換，補上空值和異常值測試。",
  transaction: "核對寫入順序、交易邊界與失敗回滾，再抽離資料存取層。",
  build: "先重現編譯環境並記錄版本，再以自動化建置驗證每次相依更新。",
  trace: "逐步核對事件與資料存取路徑，確認未解析部分後再畫分服務邊界。",
};
const focus = {
  correctness: "先確認業務行為與資料一致性，再變更實作。",
  delivery: "優先讓建置與測試可重現，降低分階段交付的風險。",
  boundaries: "先釐清程式與資料層的邊界，再選擇可獨立替換的部分。",
};
const rationale = {
  data: "優先確認錯誤是否會改變資料或造成難以回復的結果。",
  behavior: "先驗證新舊行為是否一致，避免改造改變既有業務規則。",
  reproducibility: "先排除環境差異，才能判斷改造前後的結果是否可比較。",
  uncertainty: "現有線索需要人工確認，先縮小待查範圍再決定是否改寫。",
};
const decision = z.strictObject({
  focus: z.enum(Object.keys(focus) as [keyof typeof focus, ...(keyof typeof focus)[]]),
  actions: z
    .array(
      z.strictObject({
        reason: z.enum(Object.keys(rationale) as [keyof typeof rationale, ...(keyof typeof rationale)[]]),
        id: z.string(),
        priority: z.enum(["P1", "P2", "P3"]),
        strategy: z.enum(Object.keys(strategy) as [keyof typeof strategy, ...(keyof typeof strategy)[]]),
        confidence: z.enum(["high", "medium", "low"]),
      })
    )
    .max(10),
});
const instruction =
  "Review only this static analysis metadata. Pick a project modernization focus and prioritize up to 10 distinct evidence IDs. Include the most severe risk when present. P1 is most urgent. Choose a reason for the priority and a relevant strategy for each item. Use low confidence for unresolved paths. Return only the requested JSON.";
const count = z.number().int().nonnegative();
const openResponse = z.object({
  choices: z
    .array(z.object({ finish_reason: z.literal("stop"), message: z.object({ content: z.string() }) }))
    .min(1),
  usage: z.object({ prompt_tokens: count, completion_tokens: count, total_tokens: count }).optional(),
});
const geminiResponse = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.literal("STOP"),
        content: z.object({ parts: z.array(z.object({ text: z.string(), thought: z.boolean().optional() })) }),
      })
    )
    .min(1),
  usageMetadata: z
    .object({
      promptTokenCount: count.optional(),
      candidatesTokenCount: count.optional(),
      totalTokenCount: count.optional(),
    })
    .optional(),
});
export class AIRequestError extends Error {}
abstract class JsonProvider implements AIProvider {
  abstract readonly name: Name;
  constructor(
    protected readonly config: Config,
    private readonly send: typeof fetch = fetch
  ) {}
  abstract request(prompt: string, schema: object): { url: string; headers: Record<string, string>; body: object };
  abstract decode(value: unknown): { text: string; input?: number; output?: number; total?: number };
  async generate(context: Context, signal?: AbortSignal) {
    const { timeout, retries, model, input } = this.config;
    const { runId, ...metadata } = context;
    const prompt = instruction + "\n" + JSON.stringify(metadata);
    const schema = z.toJSONSchema(decision);
    delete schema.$schema;
    const request = this.request(prompt, schema);
    const body = JSON.stringify(request.body);
    // Charge one token per serialized byte as a conservative preflight estimate.
    if (Buffer.byteLength(body) > input) throw new AIRequestError("分析資料超出輸入預算，未送出請求。");
    const timer = AbortSignal.timeout(timeout);
    const abort = signal ? AbortSignal.any([timer, signal]) : timer;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const log = { provider: this.name, model, runId, attempt: attempt + 1 };
      try {
        if (attempt) await delay(400 * 2 ** (attempt - 1), undefined, { signal: abort });
        const response = await this.send(request.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...request.headers },
          body,
          signal: abort,
          redirect: "error",
        });
        if (!response.ok) {
          await response.body?.cancel();
          logger.warn("AI request rejected", { ...log, status: response.status });
          if ([429, 500, 502, 503, 504].includes(response.status) && attempt < retries) continue;
          throw new AIRequestError(
            response.status === 429 ? "供應商流量受限，請稍後再試。" : "供應商無法處理請求，請檢查設定。"
          );
        }
        const { text, input: used, output, total } = this.decode(await response.json());
        logger.info("AI token usage", { ...log, input: used, output, total });
        const result = decision.parse(JSON.parse(text));
        const ids = new Set(result.actions.map(action => action.id));
        const severe = context.evidence.find(
          x => "severity" in x && (x.severity === "critical" || x.severity === "high")
        );
        if (
          (context.evidence.length && !ids.size) ||
          ids.size !== result.actions.length ||
          (severe && !ids.has(severe.id))
        )
          throw new Error("Invalid selection");
        return {
          version: 1,
          summary: focus[result.focus],
          actions: result.actions
            .sort((a, b) => a.priority.localeCompare(b.priority))
            .map(a => ({
              recommendation: a.priority + " · " + rationale[a.reason] + strategy[a.strategy],
              confidence: a.confidence,
              evidenceIds: [a.id],
            })),
          limitations: context.truncated ? ["每類最多提供 20 筆證據，依風險嚴重程度優先取樣。"] : [],
        };
      } catch (error) {
        if (error instanceof AIRequestError) throw error;
        logger.warn("AI request incomplete", { ...log, aborted: abort.aborted });
        if (abort.aborted) throw new AIRequestError("AI 分析逾時或已取消。");
        if (error instanceof TypeError && attempt < retries) continue;
        throw new AIRequestError("連線失敗或 AI 回覆未通過格式與證據驗證。");
      }
    }
    throw new AIRequestError("AI 請求未完成。");
  }
}
export class OpenAIProvider extends JsonProvider {
  readonly name = "openai";
  request(prompt: string, schema: object) {
    return {
      url: "https://api.openai.com/v1/chat/completions",
      headers: { Authorization: "Bearer " + this.config.key },
      body: {
        model: this.config.model,
        store: false,
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: this.config.output,
        response_format: { type: "json_schema", json_schema: { name: "modernization", strict: true, schema } },
      },
    };
  }
  decode(value: unknown) {
    const { choices, usage } = openResponse.parse(value);
    return {
      text: choices[0].message.content,
      input: usage?.prompt_tokens,
      output: usage?.completion_tokens,
      total: usage?.total_tokens,
    };
  }
}
export class GeminiProvider extends JsonProvider {
  readonly name = "gemini";
  request(prompt: string, schema: object) {
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/models/" + this.config.model + ":generateContent",
      headers: { "x-goog-api-key": this.config.key },
      body: {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          maxOutputTokens: this.config.output,
        },
      },
    };
  }
  decode(value: unknown) {
    const { candidates, usageMetadata: u } = geminiResponse.parse(value);
    return {
      text: candidates[0].content.parts
        .filter(p => !p.thought)
        .map(p => p.text)
        .join(""),
      input: u?.promptTokenCount,
      output: u?.candidatesTokenCount,
      total: u?.totalTokenCount,
    };
  }
}
