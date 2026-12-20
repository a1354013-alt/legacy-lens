import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import {
  buildDoctorStatusLabel,
  confidenceLevelLabel,
  findingSeverityLabel,
  packageResolutionLabel,
} from "@/locales/uiLabels";
import { Loader2 } from "lucide-react";
import { Evidence } from "./Evidence";
import { runLabels } from "./runLabels";
import type { PanelProps } from "./Workspace";
export function BuildDoctor({ model }: PanelProps) {
  const { inspectedRunId, returnToCurrentSource, isInspectingHistoricalRun, buildDoctorRunQuery } = model;
  const { getRunNumberLabel } = runLabels(model);
  return (
    <TabsContent value="buildDoctor" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isInspectingHistoricalRun ? "outline" : "default"}>
            {isInspectingHistoricalRun ? t("analysisV11.runSource.historical") : t("analysisV11.runSource.current")}
          </Badge>
          <span className="font-medium text-slate-950">{getRunNumberLabel(inspectedRunId)}</span>
        </div>
        {isInspectingHistoricalRun ? (
          <Button size="sm" variant="outline" onClick={returnToCurrentSource}>
            {t("analysisV11.runSource.returnToCurrent")}
          </Button>
        ) : null}
      </div>
      {buildDoctorRunQuery?.isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-slate-600" />
        </div>
      ) : null}
      {buildDoctorRunQuery?.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("analysisV11.buildDoctor.loadFailedTitle")}</AlertTitle>
          <AlertDescription>{buildDoctorRunQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {buildDoctorRunQuery?.data?.snapshot?.buildDoctor ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{t("analysisV11.buildDoctor.title")}</CardTitle>
                <CardDescription>{t("analysisV11.buildDoctor.description")}</CardDescription>
              </div>
              <Badge
                variant={
                  buildDoctorRunQuery.data.snapshot.buildDoctor.status === "blocked" ? "destructive" : "secondary"
                }
              >
                {buildDoctorStatusLabel(buildDoctorRunQuery.data.snapshot.buildDoctor.status)} /{" "}
                {buildDoctorRunQuery.data.snapshot.buildDoctor.score}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {buildDoctorRunQuery.data.snapshot.buildDoctor.status === "not_applicable" ? (
              <Alert>
                <AlertTitle>{t("analysisV11.buildDoctor.notApplicableTitle")}</AlertTitle>
                <AlertDescription>{t("analysisV11.buildDoctor.notApplicableDescription")}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-2 md:grid-cols-2">
              <span>
                {t("analysisV11.buildDoctor.compilerFamily", {
                  value:
                    buildDoctorRunQuery.data.snapshot.buildDoctor.compilerFamily.value ??
                    t("analysisV11.buildDoctor.unknown"),
                })}
              </span>
              <span>
                {t("analysisV11.buildDoctor.confidence", {
                  value: confidenceLevelLabel(buildDoctorRunQuery.data.snapshot.buildDoctor.compilerFamily.confidence),
                })}
              </span>
              <span>
                {t("analysisV11.buildDoctor.compilerEvidence", {
                  value:
                    buildDoctorRunQuery.data.snapshot.buildDoctor.compilerFamily.evidence.join(", ") ||
                    t("analysisV11.buildDoctor.none"),
                })}
              </span>
              <span>
                {t("analysisV11.buildDoctor.defines", {
                  value:
                    buildDoctorRunQuery.data.snapshot.buildDoctor.defines.join(", ") ||
                    t("analysisV11.buildDoctor.none"),
                })}
              </span>
              <span>
                {t("analysisV11.buildDoctor.configurations", {
                  value:
                    buildDoctorRunQuery.data.snapshot.buildDoctor.configurations.join(", ") ||
                    t("analysisV11.buildDoctor.none"),
                })}
              </span>
              <span>
                {t("analysisV11.buildDoctor.platforms", {
                  value:
                    buildDoctorRunQuery.data.snapshot.buildDoctor.platforms.join(", ") ||
                    t("analysisV11.buildDoctor.none"),
                })}
              </span>
            </div>
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.projectEntries")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.projectEntries.map(
                entry =>
                  `${entry.path} (${entry.kind})${entry.lineNumber ? `:${entry.lineNumber}` : ""} - ${entry.evidence}`
              )}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.searchPaths")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.searchPaths}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.includePaths")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.includePaths}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.outputPaths")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.outputPaths}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.requiredPackages")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.requiredPackages}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.runtimePackages")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.runtimePackages}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.requiredUnits")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.requiredUnits}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.missingUnits")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.missingUnits}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.unresolvedUnits")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.unresolvedUnits}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.missingPackages")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.missingPackages}
            />
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.externalDependencies")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.externalDependencies}
            />
            <div className="space-y-2">
              <h3 className="font-medium text-slate-950">{t("analysisV11.buildDoctor.packageResolutions")}</h3>
              {buildDoctorRunQuery.data.snapshot.buildDoctor.packageResolutions.length ? (
                buildDoctorRunQuery.data.snapshot.buildDoctor.packageResolutions.map(entry => (
                  <div key={entry.packageName} className="rounded-lg border px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-950">{entry.packageName}</span>
                      <Badge variant={entry.resolution === "missing" ? "destructive" : "outline"}>
                        {packageResolutionLabel(entry.resolution)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {t("analysisV11.buildDoctor.resolvedPath", {
                        value: entry.resolvedPath ?? t("analysisV11.buildDoctor.none"),
                      })}
                    </p>
                    {entry.references?.length ? (
                      <div className="mt-2 space-y-1">
                        <p className="text-slate-600">{t("analysisV11.buildDoctor.references")}</p>
                        {entry.references.map((reference, index) => (
                          <p
                            key={`${reference.sourceFile}:${reference.lineNumber ?? index}:${reference.rawValue}`}
                            className="text-slate-500"
                          >
                            <Evidence path={reference.sourceFile} line={reference.lineNumber}>
                              {t("analysisV11.buildDoctor.evidence", {
                                value: `${reference.sourceFile}${reference.lineNumber ? `:${reference.lineNumber}` : ""} | ${reference.rawValue}${reference.condition ? ` | ${reference.condition}` : ""}${reference.resolvedPath ? ` | ${reference.resolvedPath}` : ""}`,
                              })}
                            </Evidence>
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500">
                        {t("analysisV11.buildDoctor.evidence", {
                          value: entry.evidence.join(" | ") || t("analysisV11.buildDoctor.none"),
                        })}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-slate-500">{t("analysisV11.buildDoctor.noPackageResolutions")}</p>
              )}
            </div>
            {(["blocker", "error", "warning", "info"] as const).map(severity => {
              const findings = (buildDoctorRunQuery.data.snapshot?.buildDoctor.findings ?? []).filter(
                finding => finding.severity === severity
              );
              return (
                <div key={severity} className="space-y-2">
                  <h3 className="font-medium text-slate-950">
                    {t("analysisV11.buildDoctor.findings", {
                      severity: findingSeverityLabel(severity),
                      count: findings.length,
                    })}
                  </h3>
                  {findings.length ? (
                    findings.map(finding => (
                      <div
                        key={`${finding.code}:${finding.title}:${finding.evidence ?? ""}`}
                        className="rounded-lg border px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={finding.severity === "blocker" ? "destructive" : "outline"}>
                            {findingSeverityLabel(finding.severity)}
                          </Badge>
                          <span className="font-medium text-slate-950">{finding.title}</span>
                          <span className="text-slate-500">{finding.confidence}</span>
                        </div>
                        <p className="mt-1 text-slate-700">{finding.description}</p>
                        <p className="mt-1 text-slate-600">{finding.recommendation}</p>
                        {finding.sourceFile ? (
                          <p className="mt-1 text-slate-500">
                            <Evidence path={finding.sourceFile} line={finding.lineNumber}>
                              {t("analysisV11.buildDoctor.source", {
                                value: `${finding.sourceFile}${finding.lineNumber ? `:${finding.lineNumber}` : ""}`,
                              })}
                            </Evidence>
                          </p>
                        ) : null}
                        {finding.evidence ? (
                          <p className="mt-1 text-slate-500">
                            {t("analysisV11.buildDoctor.evidence", { value: finding.evidence })}
                          </p>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500">
                      {t("analysisV11.buildDoctor.noFindings", { severity: findingSeverityLabel(severity) })}
                    </p>
                  )}
                </div>
              );
            })}
            <BuildDoctorList
              title={t("analysisV11.buildDoctor.limitations")}
              items={buildDoctorRunQuery.data.snapshot.buildDoctor.limitations}
            />
          </CardContent>
        </Card>
      ) : !buildDoctorRunQuery?.isLoading && !buildDoctorRunQuery?.error ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-slate-600">
            {t("analysisV11.buildDoctor.unavailable")}
          </CardContent>
        </Card>
      ) : null}
    </TabsContent>
  );
}
function BuildDoctorList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-2">
      <h3 className="font-medium text-slate-950">{title}</h3>
      {items.length ? (
        <div className="grid gap-2 md:grid-cols-2">
          {items.map(item => (
            <div key={item} className="rounded-lg border px-3 py-2 text-slate-700">
              {item}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-500">{t("analysisV11.buildDoctor.noItems")}</p>
      )}
    </div>
  );
}
