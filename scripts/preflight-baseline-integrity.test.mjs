import { describe, expect, it } from "vitest";
import {
  parseDatabaseUrl,
  redactDatabaseUrl,
} from "./preflight-baseline-integrity.mjs";

describe("baseline integrity preflight helpers", () => {
  it("parses valid mysql database URLs", () => {
    expect(
      parseDatabaseUrl("mysql://demo:secret@127.0.0.1:3306/legacy_lens_ci")
    ).toMatchObject({
      schemaName: "legacy_lens_ci",
    });
  });

  it("rejects malformed or non-mysql database URLs", () => {
    expect(() => parseDatabaseUrl("")).toThrow("DATABASE_URL is required");
    expect(() => parseDatabaseUrl("postgres://demo:secret@127.0.0.1:5432/app")).toThrow(
      "must use the mysql:// protocol"
    );
    expect(() => parseDatabaseUrl("mysql://demo:secret@127.0.0.1")).toThrow(
      "must include a database name"
    );
  });

  it("redacts passwords in diagnostic database URLs", () => {
    expect(
      redactDatabaseUrl("mysql://demo:super-secret@127.0.0.1:3306/legacy_lens_ci")
    ).toContain("demo:***@127.0.0.1:3306/legacy_lens_ci");
  });
});
