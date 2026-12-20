import { it, expect, vi } from "vitest";
import type { AnalysisRunDetail } from "../../shared/contracts";
import { AIService, buildAIContext } from "./aiService";

const run = {
  id: 7,
  warningCount: 1,
  snapshot: {
    risks: [{ category: "sql", severity: "high", codeSnippet: "PRIVATE" }],
    buildDoctor: { findings: [] },
    flowTraces: [],
  },
} as unknown as AnalysisRunDetail;

it("stays disabled without a provider and never builds context without a snapshot", async () => {
  expect(await new AIService().advise({ ...run, snapshot: null })).toEqual({ status: "disabled" });
  expect(() => buildAIContext({ ...run, snapshot: null })).toThrow();
  expect(JSON.stringify(buildAIContext(run))).not.toContain("PRIVATE");
});
it("validates provider output and requires evidence from the requested snapshot", async () => {
  const response = (id: string) => ({
    version: 1,
    summary: "review",
    limitations: [],
    actions: [{ recommendation: "inspect", confidence: "high", evidenceIds: [id] }],
  });
  const generate = vi
    .fn()
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce(response("risk/1"))
    .mockResolvedValueOnce(response("risk/0"));
  const service = new AIService({ name: "gemini", generate });
  await expect(service.advise(run)).rejects.toThrow();
  await expect(service.advise(run)).rejects.toThrow("Unknown snapshot evidence");
  expect(await service.advise(run)).toMatchObject({ status: "ready", runId: 7 });
});
