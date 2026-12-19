/* global URL, console, process */

import mysql from "mysql2/promise";
import { pathToFileURL } from "node:url";

const mismatchQuery = `
SELECT
  b.projectId AS baselineProjectId,
  b.analysisResultId,
  r.projectId AS resultProjectId
FROM analysisBaselines b
LEFT JOIN analysisResults r
  ON r.id = b.analysisResultId
WHERE r.id IS NULL
   OR r.projectId <> b.projectId
LIMIT 20
`;

export function redactDatabaseUrl(databaseUrl) {
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.password) {
      parsed.password = "***";
    }
    return parsed.toString();
  } catch {
    return "<invalid DATABASE_URL>";
  }
}

export function parseDatabaseUrl(databaseUrl) {
  if (typeof databaseUrl !== "string" || databaseUrl.trim().length === 0) {
    throw new Error("[baseline-preflight] DATABASE_URL is required.");
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("[baseline-preflight] DATABASE_URL must be a valid mysql:// URL.");
  }

  if (parsed.protocol !== "mysql:") {
    throw new Error("[baseline-preflight] DATABASE_URL must use the mysql:// protocol.");
  }

  const schemaName = decodeURIComponent(parsed.pathname.replace(/^\//, "").trim());
  if (!schemaName) {
    throw new Error("[baseline-preflight] DATABASE_URL must include a database name.");
  }

  return {
    uri: parsed.toString(),
    schemaName,
  };
}

async function getTablePresence(connection, schemaName) {
  const [rows] = await connection.query(
    `
      SELECT table_name AS tableName
      FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name IN ('analysisBaselines', 'analysisResults')
    `,
    [schemaName]
  );

  const present = new Set(rows.map((row) => String(row.tableName)));
  return {
    hasAnalysisBaselines: present.has("analysisBaselines"),
    hasAnalysisResults: present.has("analysisResults"),
  };
}

export async function runBaselineIntegrityPreflight(databaseUrl) {
  const { uri, schemaName } = parseDatabaseUrl(databaseUrl);
  const connection = await mysql.createConnection({ uri });

  try {
    const presence = await getTablePresence(connection, schemaName);

    if (!presence.hasAnalysisBaselines && !presence.hasAnalysisResults) {
      return {
        ok: true,
        skipped: true,
        reason: "baseline_tables_absent",
        details:
          "analysisBaselines and analysisResults do not exist yet; skipping baseline integrity preflight before initial migrations.",
      };
    }

    if (!presence.hasAnalysisBaselines || !presence.hasAnalysisResults) {
      throw new Error(
        "[baseline-preflight] Expected analysisBaselines and analysisResults to either both exist or both be absent before migration."
      );
    }

    const [rows] = await connection.query(mismatchQuery);
    if (rows.length > 0) {
      const sampleRows = JSON.stringify(rows, null, 2);
      throw new Error(
        [
          "[baseline-preflight] Refusing to run migrations because analysisBaselines contains rows that do not match analysisResults(projectId, id).",
          "[baseline-preflight] Fix the inconsistent baseline rows, then rerun migration.",
          "[baseline-preflight] Diagnostic query:",
          mismatchQuery.trim(),
          "[baseline-preflight] Sample mismatches:",
          sampleRows,
        ].join("\n")
      );
    }

    return {
      ok: true,
      skipped: false,
      reason: "baseline_integrity_ok",
      details:
        "analysisBaselines rows match analysisResults(projectId, id); baseline integrity preflight passed.",
    };
  } catch (error) {
    if (error instanceof Error) {
      error.message = `${error.message}\n[baseline-preflight] DATABASE_URL=${redactDatabaseUrl(databaseUrl)}`;
    }
    throw error;
  } finally {
    await connection.end();
  }
}

async function main() {
  const result = await runBaselineIntegrityPreflight(process.env.DATABASE_URL);
  console.log(
    `[baseline-preflight] ${result.details}`
  );
}

const invokedAsScript =
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (invokedAsScript) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
