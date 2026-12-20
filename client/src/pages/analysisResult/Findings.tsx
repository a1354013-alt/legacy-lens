import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import {
  dependencyKindLabel,
  dependencyTargetKindLabel,
  fieldOperationLabel,
  riskSeverityLabel,
  riskTypeLabel,
  ruleTypeLabel,
  symbolKindLabel,
} from "@/locales/uiLabels";
import {
  dependencyKinds,
  dependencyTargetKinds,
  fieldDependencyOperationTypes,
  riskSeverities,
  riskTypes,
  ruleTypes,
  symbolKinds,
} from "@shared/contracts";
import { Loader2 } from "lucide-react";
import { type ReactNode } from "react";
import { DependencySummary, PaginationControls, RiskPanel, RulePanel } from "./components";
import { Evidence } from "./Evidence";
import { FilterCard } from "./PanelParts";
import type { PanelProps } from "./Workspace";
export function Findings({ model }: PanelProps) {
  const {
    symbolSearch,
    setSymbolSearch,
    symbolKind,
    setSymbolKind,
    symbolPage,
    setSymbolPage,
    fieldSearch,
    setFieldSearch,
    fieldTable,
    setFieldTable,
    fieldPage,
    setFieldPage,
    riskSearch,
    setRiskSearch,
    riskSeverity,
    setRiskSeverity,
    riskType,
    setRiskType,
    riskFile,
    setRiskFile,
    riskCriticalOnly,
    setRiskCriticalOnly,
    hideDuplicateRisks,
    setHideDuplicateRisks,
    riskPage,
    setRiskPage,
    ruleSearch,
    setRuleSearch,
    ruleType,
    setRuleType,
    ruleFile,
    setRuleFile,
    hideDuplicateRules,
    setHideDuplicateRules,
    rulePage,
    setRulePage,
    dependencySearch,
    setDependencySearch,
    dependencyType,
    setDependencyType,
    dependencyTargetKind,
    setDependencyTargetKind,
    hideStandardLibraryDependencies,
    setHideStandardLibraryDependencies,
    dependencyPage,
    setDependencyPage,
    fieldDependencySearch,
    setFieldDependencySearch,
    fieldDependencyTable,
    setFieldDependencyTable,
    fieldDependencyOperationType,
    setFieldDependencyOperationType,
    fieldDependencyPage,
    setFieldDependencyPage,
    symbolsQuery,
    fieldsQuery,
    risksQuery,
    rulesQuery,
    dependenciesQuery,
    fieldDependenciesQuery,
    snapshot,
  } = model;
  return (
    <>
      {" "}
      <TabsContent value="symbols" className="space-y-4">
        <FilterCard title={t("analysis.filters.symbolsTitle")} description={t("analysis.filters.symbolsDescription")}>
          <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
            <Input
              value={symbolSearch}
              onChange={event => {
                setSymbolSearch(event.target.value);
                setSymbolPage(1);
              }}
              placeholder={t("analysis.filters.symbolSearch")}
            />
            <Select
              value={symbolKind}
              onValueChange={value => {
                setSymbolKind(value);
                setSymbolPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.kindPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allKinds")}</SelectItem>
                {symbolKinds.map(value => (
                  <SelectItem key={value} value={value}>
                    {symbolKindLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </FilterCard>
        <PaginationControls
          total={symbolsQuery.data?.total ?? 0}
          page={symbolsQuery.data?.page ?? symbolPage}
          pageCount={symbolsQuery.data?.pageCount ?? 0}
          onPrev={() => setSymbolPage(value => Math.max(1, value - 1))}
          onNext={() => setSymbolPage(value => value + 1)}
        />
        <ListCard
          loading={symbolsQuery.isLoading}
          items={(symbolsQuery.data?.items ?? []).map(symbol => (
            <div key={symbol.id} className="rounded-lg border px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-950">{symbol.name}</span>
                <Badge variant="outline">{symbolKindLabel(symbol.type)}</Badge>
              </div>
              <p className="text-slate-600">
                <Evidence path={symbol.filePath} line={symbol.startLine}>
                  {symbol.filePath ?? t("analysis.empty.unknownFile")}
                </Evidence>
              </p>
              <p className="text-slate-500">
                {t("analysis.list.lineRange", { start: symbol.startLine, end: symbol.endLine })}
              </p>
            </div>
          ))}
          emptyText={t("analysis.empty.noSymbols")}
        />
      </TabsContent>
      <TabsContent value="fields" className="space-y-4">
        <FilterCard title={t("analysis.filters.fieldsTitle")} description={t("analysis.filters.fieldsDescription")}>
          <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
            <Input
              value={fieldSearch}
              onChange={event => {
                setFieldSearch(event.target.value);
                setFieldPage(1);
              }}
              placeholder={t("analysis.filters.fieldSearch")}
            />
            <Select
              value={fieldTable}
              onValueChange={value => {
                setFieldTable(value);
                setFieldPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.tablePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allTables")}</SelectItem>
                {(snapshot?.fieldTables ?? []).map(table => (
                  <SelectItem key={table.tableName} value={table.tableName}>
                    {table.tableName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </FilterCard>
        <PaginationControls
          total={fieldsQuery.data?.total ?? 0}
          page={fieldsQuery.data?.page ?? fieldPage}
          pageCount={fieldsQuery.data?.pageCount ?? 0}
          onPrev={() => setFieldPage(value => Math.max(1, value - 1))}
          onNext={() => setFieldPage(value => value + 1)}
        />
        <ListCard
          loading={fieldsQuery.isLoading}
          items={(fieldsQuery.data?.items ?? []).map(field => (
            <div key={field.id} className="rounded-lg border px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-950">
                  {field.tableName}.{field.fieldName}
                </span>
                <Badge variant="outline">{field.fieldType ?? t("common.unknown")}</Badge>
              </div>
              <p className="text-slate-500">
                {t("analysis.list.fieldStats", {
                  references: field.referenceCount,
                  reads: field.readCount,
                  writes: field.writeCount,
                })}
              </p>
            </div>
          ))}
          emptyText={t("analysis.empty.noFields")}
        />
      </TabsContent>
      <TabsContent value="dependencies" className="space-y-4">
        <FilterCard
          title={t("analysis.filters.dependenciesTitle")}
          description={t("analysis.filters.dependenciesDescription")}
        >
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              value={dependencySearch}
              onChange={event => {
                setDependencySearch(event.target.value);
                setDependencyPage(1);
              }}
              placeholder={t("analysis.filters.dependencySearch")}
            />
            <Select
              value={dependencyType}
              onValueChange={value => {
                setDependencyType(value);
                setDependencyPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.dependencyTypePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allDependencyTypes")}</SelectItem>
                {dependencyKinds.map(value => (
                  <SelectItem key={value} value={value}>
                    {dependencyKindLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={dependencyTargetKind}
              onValueChange={value => {
                setDependencyTargetKind(value);
                setDependencyPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.targetKindPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allTargetKinds")}</SelectItem>
                {dependencyTargetKinds.map(value => (
                  <SelectItem key={value} value={value}>
                    {dependencyTargetKindLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Checkbox
              id="hide-standard-library"
              checked={hideStandardLibraryDependencies}
              onCheckedChange={checked => {
                setHideStandardLibraryDependencies(Boolean(checked));
                setDependencyPage(1);
              }}
            />
            <Label htmlFor="hide-standard-library">隱藏標準函式庫</Label>
          </div>
        </FilterCard>
        <DependencySummary
          hiddenCount={
            dependenciesQuery.data?.summary.hiddenByDefaultCount ??
            snapshot?.dependencySummary.hiddenByDefaultCount ??
            0
          }
          internalCount={
            dependenciesQuery.data?.summary.internalCount ?? snapshot?.dependencySummary.internalCount ?? 0
          }
          standardLibraryCount={
            dependenciesQuery.data?.summary.standardLibraryCount ??
            snapshot?.dependencySummary.standardLibraryCount ??
            0
          }
        />
        <PaginationControls
          total={dependenciesQuery.data?.total ?? 0}
          page={dependenciesQuery.data?.page ?? dependencyPage}
          pageCount={dependenciesQuery.data?.pageCount ?? 0}
          onPrev={() => setDependencyPage(value => Math.max(1, value - 1))}
          onNext={() => setDependencyPage(value => value + 1)}
        />
        <ListCard
          loading={dependenciesQuery.isLoading}
          items={(dependenciesQuery.data?.items ?? []).map(dependency => (
            <div key={dependency.id} className="rounded-lg border px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-950">{dependency.sourceSymbolName}</span>
                <Badge variant="outline">{dependencyKindLabel(dependency.dependencyType)}</Badge>
              </div>
              <p className="text-slate-600">
                {t("analysis.list.target", {
                  target: dependency.targetSymbolName ?? dependency.targetExternalName ?? t("common.unknown"),
                })}
              </p>
              <p className="text-slate-500">
                {dependencyTargetKindLabel(dependency.targetKind)}
                {dependency.lineNumber ? ` / ${t("analysis.list.lineNumber", { line: dependency.lineNumber })}` : ""}
              </p>
            </div>
          ))}
          emptyText={t("analysis.empty.noDependencies")}
        />
      </TabsContent>
      <TabsContent value="fieldDependencies" className="space-y-4">
        <FilterCard
          title={t("analysis.filters.fieldDependenciesTitle")}
          description={t("analysis.filters.fieldDependenciesDescription")}
        >
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              value={fieldDependencySearch}
              onChange={event => {
                setFieldDependencySearch(event.target.value);
                setFieldDependencyPage(1);
              }}
              placeholder={t("analysis.filters.fieldDependencySearch")}
            />
            <Select
              value={fieldDependencyTable}
              onValueChange={value => {
                setFieldDependencyTable(value);
                setFieldDependencyPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.tablePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allTables")}</SelectItem>
                {(snapshot?.fieldTables ?? []).map(table => (
                  <SelectItem key={table.tableName} value={table.tableName}>
                    {table.tableName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={fieldDependencyOperationType}
              onValueChange={value => {
                setFieldDependencyOperationType(value);
                setFieldDependencyPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.operationTypePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allOperations")}</SelectItem>
                {fieldDependencyOperationTypes.map(value => (
                  <SelectItem key={value} value={value}>
                    {fieldOperationLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </FilterCard>
        <PaginationControls
          total={fieldDependenciesQuery.data?.total ?? 0}
          page={fieldDependenciesQuery.data?.page ?? fieldDependencyPage}
          pageCount={fieldDependenciesQuery.data?.pageCount ?? 0}
          onPrev={() => setFieldDependencyPage(value => Math.max(1, value - 1))}
          onNext={() => setFieldDependencyPage(value => value + 1)}
        />
        <ListCard
          loading={fieldDependenciesQuery.isLoading}
          items={(fieldDependenciesQuery.data?.items ?? []).map(item => (
            <div key={item.id} className="rounded-lg border px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-950">
                  {item.tableName}.{item.fieldName}
                </span>
                <Badge variant="outline">{fieldOperationLabel(item.operationType)}</Badge>
              </div>
              <p className="text-slate-600">{item.symbolName}</p>
              <p className="text-slate-500">
                {item.context ?? t("analysis.empty.noContext")}
                {item.lineNumber ? ` / ${t("analysis.list.lineNumber", { line: item.lineNumber })}` : ""}
              </p>
            </div>
          ))}
          emptyText={t("analysis.empty.noFieldDependencies")}
        />
      </TabsContent>
      <TabsContent value="risks" className="space-y-4">
        <FilterCard title={t("analysis.filters.risksTitle")} description={t("analysis.filters.risksDescription")}>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              value={riskSearch}
              onChange={event => {
                setRiskSearch(event.target.value);
                setRiskPage(1);
              }}
              placeholder={t("analysis.filters.riskSearch")}
            />
            <Select
              value={riskSeverity}
              onValueChange={value => {
                setRiskSeverity(value);
                setRiskPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.severityPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allSeverities")}</SelectItem>
                {riskSeverities.map(severity => (
                  <SelectItem key={severity} value={severity}>
                    {riskSeverityLabel(severity)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Select
              value={riskType}
              onValueChange={value => {
                setRiskType(value);
                setRiskPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="風險類型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部風險類型</SelectItem>
                {riskTypes.map(value => (
                  <SelectItem key={value} value={value}>
                    {riskTypeLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={riskFile}
              onChange={event => {
                setRiskFile(event.target.value);
                setRiskPage(1);
              }}
              placeholder={t("analysis.filters.filePlaceholder")}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <Checkbox
                id="risk-critical-only"
                checked={riskCriticalOnly}
                onCheckedChange={checked => {
                  setRiskCriticalOnly(Boolean(checked));
                  setRiskPage(1);
                }}
              />
              <Label htmlFor="risk-critical-only">{t("analysis.filters.criticalOnly")}</Label>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                id="hide-duplicate-risks"
                checked={hideDuplicateRisks}
                onCheckedChange={checked => {
                  setHideDuplicateRisks(Boolean(checked));
                  setRiskPage(1);
                }}
              />
              <Label htmlFor="hide-duplicate-risks">{t("analysis.filters.hideDuplicates")}</Label>
            </div>
          </div>
        </FilterCard>
        <PaginationControls
          total={risksQuery.data?.total ?? 0}
          page={risksQuery.data?.page ?? riskPage}
          pageCount={risksQuery.data?.pageCount ?? 0}
          onPrev={() => setRiskPage(value => Math.max(1, value - 1))}
          onNext={() => setRiskPage(value => value + 1)}
        />
        <RiskPanel loading={risksQuery.isLoading} items={risksQuery.data?.items ?? []} />
      </TabsContent>
      <TabsContent value="rules" className="space-y-4">
        <FilterCard title={t("analysis.filters.rulesTitle")} description={t("analysis.filters.rulesDescription")}>
          <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
            <Input
              value={ruleSearch}
              onChange={event => {
                setRuleSearch(event.target.value);
                setRulePage(1);
              }}
              placeholder={t("analysis.filters.ruleSearch")}
            />
            <Select
              value={ruleType}
              onValueChange={value => {
                setRuleType(value);
                setRulePage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("analysis.filters.ruleTypePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("analysis.filters.allRuleTypes")}</SelectItem>
                {ruleTypes.map(value => (
                  <SelectItem key={value} value={value}>
                    {ruleTypeLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-[2fr_1fr]">
            <Input
              value={ruleFile}
              onChange={event => {
                setRuleFile(event.target.value);
                setRulePage(1);
              }}
              placeholder={t("analysis.filters.filePlaceholder")}
            />
            <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
              <Checkbox
                id="hide-duplicate-rules"
                checked={hideDuplicateRules}
                onCheckedChange={checked => {
                  setHideDuplicateRules(Boolean(checked));
                  setRulePage(1);
                }}
              />
              <Label htmlFor="hide-duplicate-rules">{t("analysis.filters.hideDuplicates")}</Label>
            </div>
          </div>
        </FilterCard>
        <PaginationControls
          total={rulesQuery.data?.total ?? 0}
          page={rulesQuery.data?.page ?? rulePage}
          pageCount={rulesQuery.data?.pageCount ?? 0}
          onPrev={() => setRulePage(value => Math.max(1, value - 1))}
          onNext={() => setRulePage(value => value + 1)}
        />
        <RulePanel loading={rulesQuery.isLoading} items={rulesQuery.data?.items ?? []} />
      </TabsContent>
    </>
  );
}
function ListCard({ loading, items, emptyText }: { loading: boolean; items: ReactNode[]; emptyText: string }) {
  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-6 animate-spin text-slate-600" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-slate-600">{emptyText}</CardContent>
      </Card>
    );
  }

  return <div className="space-y-3">{items}</div>;
}
