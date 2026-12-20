import { describe, it, expect, vi, afterEach } from "vitest";
import { OpenAIProvider, GeminiProvider, aiConfig } from "./aiProviders";
import { AIService, buildAIContext } from "./aiService";
import type { AnalysisRunDetail } from "../../shared/contracts";
import { logger } from "../_core/logger";

const run = {
  id: 321,
  runNumber: 7,
  warningCount: 2,
  snapshot: {
    risks: [
      { severity: "low", category: "other", title: "SECRET" },
      {
        severity: "critical",
        category: "multiple_writes",
        title: "SECRET",
        sourceFile: "SECRET.pas",
        lineNumber: 15,
        codeSnippet: "SECRET SQL",
      },
    ],
    buildDoctor: { findings: [{ severity: "warning", confidence: "low", code: "SECRET" }] },
    flowTraces: [],
  },
} as unknown as AnalysisRunDetail;
const config = aiConfig({ AI_ENABLED: "true", OPENAI_API_KEY: "test-key", OPENAI_MODEL: "configured-model" })[0];
const decision = {
  focus: "correctness",
  actions: [{ id: "risk/1", reason: "data", strategy: "transaction", priority: "P1", confidence: "medium" }],
};
const response = (text = JSON.stringify(decision)) =>
  Response.json({
    choices: [{ finish_reason: "stop", message: { content: text } }],
    usage: { prompt_tokens: 230, completion_tokens: 80, total_tokens: 310 },
  });
afterEach(() => {
  vi.restoreAllMocks();
});
describe("AI metadata transports", () => {
  it("requires opt-in and a configured model", () => {
    expect(aiConfig({ OPENAI_API_KEY: "test", OPENAI_MODEL: "test" })).toEqual([]);
    expect(aiConfig({ AI_ENABLED: "true", GEMINI_API_KEY: "test" })).toEqual([]);
    expect(
      aiConfig({ AI_ENABLED: "true", AI_PROVIDER: "openai", GEMINI_API_KEY: "test", GEMINI_MODEL: "model" })
    ).toEqual([]);
  });
  it("uses a configured OpenAI schema and resolves evidence locally", async () => {
    const log = vi.spyOn(logger, "info").mockImplementation(() => {});
    const send = vi.fn().mockResolvedValue(response());
    const result = await new AIService(new OpenAIProvider(config, send)).advise(run);
    expect(result).toMatchObject({ runId: 321, references: [{ line: 15, path: "SECRET.pas", id: "risk/1" }] });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    expect(init.body).not.toMatch(/SECRET|test-key|runId/);
    expect(JSON.parse(init.body)).toMatchObject({
      model: "configured-model",
      store: false,
      response_format: { json_schema: { strict: true } },
      max_completion_tokens: 1800,
    });
    expect(log).toHaveBeenCalledWith("AI token usage", expect.objectContaining({ total: 310 }));
  });
  it("uses Gemini JSON mode without a key in the URL", async () => {
    const send = vi
      .fn()
      .mockResolvedValue(
        Response.json({
          candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(decision) }] } }],
          usageMetadata: { totalTokenCount: 42 },
        })
      );
    await new AIService(new GeminiProvider({ ...config, name: "gemini" }, send)).advise(run);
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/configured-model:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body).generationConfig).toMatchObject({
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object" },
    });
    expect(init.body).not.toContain("SECRET");
  });
  it("retries transient responses only within budget", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(response());
    await new AIService(new OpenAIProvider(config, send)).advise(run);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("blocks oversized requests and refuses invalid entities", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(response(JSON.stringify({ ...decision, fiction: "MadeUpFunction" })))
      .mockResolvedValueOnce(response("bad"))
      .mockResolvedValueOnce(new Response("test-key", { status: 401 }));
    await expect(
      new OpenAIProvider({ ...config, input: 512 }, send).generate(buildAIContext(run))
    ).rejects.toThrow("預算");
    expect(send).not.toHaveBeenCalled();
    const service = new AIService(new OpenAIProvider(config, send));
    for (let i = 0; i < 3; i++) await expect(service.advise(run)).rejects.toThrow(/格式|供應商/);
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("aborts on timeout without retrying", async () => {
    const send = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))
        )
    );
    await expect(new AIService(new OpenAIProvider({ ...config, timeout: 10 }, send)).advise(run)).rejects.toThrow(
      "逾時"
    );
    expect(send).toHaveBeenCalledOnce();
  });
});
