// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { SourceViewer } from "./SourceViewer";
import { FlowNode, SourceContext } from "./Evidence";
import { ImpactGraph } from "@/components/ImpactGraph";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/trpc", () => ({
  trpc: {
    analysis: {
      getRun: {
        useQuery: () => ({
          data: {
            runNumber: 3,
            snapshot: {
              sourceManifest: [{ path: "a.pas" }, { path: "b.pas" }],
              symbols: [],
              rules: [],
              risks: [{ sourceFile: "a.pas", lineNumber: 202, title: "Risk" }],
              fieldDependencies: [],
              flowTraces: [],
              buildDoctor: { findings: [] },
            },
          },
        }),
      },
      getSource: { useQuery: query },
    },
  },
}));
afterEach(cleanup);
it("jumps across pages and preserves only historical evidence for unavailable files", () => {
  query.mockImplementation(({ path }) => ({
    data: path === "a.pas" ? "unit Demo;" + Array(202).join("\n") + "begin" : null,
  }));
  render(<SourceViewer projectId={1} runId={8} target={{ path: "a.pas", line: 202 }} />);
  expect(screen.getByText("begin").tagName).toBe("SPAN");
  fireEvent.click(screen.getByText("上一頁"));
  expect(screen.getByText("unit")).toBeTruthy();
  fireEvent.click(screen.getByText(/L202/));
  expect(screen.getByText("begin")).toBeTruthy();
  fireEvent.click(screen.getByText("b.pas"));
  expect(screen.queryByText("begin")).toBeNull();
  expect(screen.getByText(/無相符版本/)).toBeTruthy();
  expect(query).toHaveBeenLastCalledWith({ projectId: 1, runId: 8, path: "b.pas" });
});
it("expands source-backed flow steps", () => {
  const open = vi.fn();
  render(
    <SourceContext.Provider value={open}>
      <FlowNode
        step={{
          id: "a",
          type: "sql",
          label: "read",
          filePath: "a.pas",
          lineNumber: 12,
          confidence: "high",
          evidence: "SELECT id",
        }}
      >
        read
      </FlowNode>
    </SourceContext.Provider>
  );
  fireEvent.click(screen.getByText("read"));
  expect(screen.getByText("SELECT id")).toBeTruthy();
  fireEvent.click(screen.getByText(/查看原始碼/));
  expect(open).toHaveBeenCalledWith({ path: "a.pas", line: 12 });
});
it("filters impact branches and follows typed nodes", () => {
  const follow = vi.fn();
  render(
    <ImpactGraph
      follow={follow}
      result={{
        target: "Save",
        targetType: "symbol",
        affectedTables: ["Orders", "Users"],
        affectedFiles: [],
        affectedSymbols: [],
        affectedFields: [],
        affectedRisks: [],
        affectedRules: [],
        dependencyChains: [["Save", "Orders"]],
        summary: "",
        affectedCount: 2,
        confidence: 1,
        warnings: [],
      }}
    />
  );
  fireEvent.change(screen.getByPlaceholderText("篩選相依節點或路徑"), { target: { value: "ord" } });
  expect(screen.queryByText("Users")).toBeNull();
  fireEvent.click(screen.getByText("追蹤 →"));
  expect(follow).toHaveBeenCalledWith({ target: "Orders", type: "sql_table" });
});
