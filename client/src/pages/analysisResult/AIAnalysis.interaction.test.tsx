// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi, it, expect, afterEach } from "vitest";
import { AIAnalysis } from "./AIAnalysis";
import { SourceContext } from "./Evidence";
const mock = vi.hoisted(() => ({
  options: ["openai", "gemini"],
  mutate: vi.fn(),
  reset: vi.fn(),
  data: null as unknown,
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    analysis: {
      aiOptions: { useQuery: () => ({ data: mock.options }) },
      listRuns: {
        useQuery: () => ({
          data: { items: [7, 8].map(id => ({ id, runNumber: id, createdAt: new Date() })), pageCount: 1 },
        }),
      },
      aiAdvice: { useMutation: () => mock },
    },
  },
}));
afterEach(() => {
  cleanup();
  mock.options = ["openai", "gemini"];
  mock.data = null;
  vi.clearAllMocks();
});
it("keeps disabled mode local", () => {
  mock.options = [];
  render(<AIAnalysis projectId={4} initialRun={7} />);
  expect(screen.getByText(/AI 未啟用/)).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(mock.mutate).not.toHaveBeenCalled();
});
it("requires explicit consent for the selected provider and run on every request", () => {
  render(<AIAnalysis projectId={4} initialRun={7} />);
  const submit = screen.getByRole("button", { name: "產生 AI 分析" });
  fireEvent.click(submit);
  expect(mock.mutate).not.toHaveBeenCalled();
  const box = screen.getByRole("checkbox");
  fireEvent.click(box);
  fireEvent.change(screen.getByLabelText("供應商"), { target: { value: "gemini" } });
  expect((box as HTMLInputElement).checked).toBe(false);
  fireEvent.click(box);
  fireEvent.change(screen.getByLabelText("分析版本"), { target: { value: "8" } });
  fireEvent.click(submit);
  expect(mock.mutate).not.toHaveBeenCalled();
  fireEvent.click(box);
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(mock.mutate).toHaveBeenCalledOnce();
  expect(mock.mutate).toHaveBeenCalledWith({ provider: "gemini", runId: 8, projectId: 4, consent: true });
});
it("copies grounded advice and opens the cited snapshot", async () => {
  mock.data = {
    status: "ready",
    provider: "openai",
    runId: 7,
    runNumber: 2,
    totals: { files: 3, symbols: 2, risks: 1, high: 1 },
    advice: { summary: "優先檢查", actions: [{ recommendation: "P1", confidence: "medium" }], limitations: [] },
    references: [{ id: "risk/0", title: "風險", path: "a.pas", line: 42, severity: "high", impact: "核對" }],
  };
  const open = vi.fn(),
    writeText = vi.fn();
  const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  try {
    render(
      <SourceContext.Provider value={open}>
        <AIAnalysis projectId={4} initialRun={7} />
      </SourceContext.Provider>
    );
    fireEvent.click(screen.getByText("a.pas:42"));
    expect(open).toHaveBeenCalledWith({ runId: 7, path: "a.pas", line: 42 });
    fireEvent.click(screen.getByText("複製分析"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("a.pas:42")));
  } finally {
    if (previous) Object.defineProperty(navigator, "clipboard", previous);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});
