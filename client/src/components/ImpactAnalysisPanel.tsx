import { useState } from "react";
import { AlertCircle, Info, Loader2, Search } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getAffectedComponentCount } from "./impactAnalysisSummary";
import { ImpactGraph, type ImpactPoint } from "./ImpactGraph";
import type { ImpactTargetType } from "@shared/contracts";
import { t } from "@/locales";
import { impactTargetTypeLabel } from "@/locales/uiLabels";

interface ImpactAnalysisPanelProps {
  projectId: number;
}

export function ImpactAnalysisPanel({ projectId }: ImpactAnalysisPanelProps) {
  const [target, setTarget] = useState("");
  const [type, setType] = useState<ImpactTargetType>("auto");
  const [searchTarget, setSearchTarget] = useState("");
  const [searchType, setSearchType] = useState<ImpactTargetType>("auto");

  const impactQuery = trpc.analysis.getImpact.useQuery(
    { projectId, target: searchTarget, type: searchType },
    { enabled: searchTarget.trim().length > 0, refetchOnWindowFocus: false }
  );

  const handleAnalyze = () => {
    const nextTarget = target.trim();
    if (!nextTarget) return;

    setTrail([]);
    setSearchTarget(nextTarget);
    setSearchType(type);
  };

  const [trail, setTrail] = useState<ImpactPoint[]>([]);
  function follow(point: ImpactPoint) {
    setTarget(point.target);
    setType(point.type);
    setSearchTarget(point.target);
    setSearchType(point.type);
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("impact.title")}</CardTitle>
          <CardDescription>{t("impact.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert className="mb-4">
            <Info className="h-4 w-4" />
            <AlertTitle>{t("impact.disclaimerTitle")}</AlertTitle>
            <AlertDescription>{t("impact.disclaimerDescription")}</AlertDescription>
          </Alert>
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <Input
                placeholder={t("impact.placeholder")}
                className="pl-9"
                value={target}
                onChange={event => setTarget(event.target.value)}
                onKeyDown={event => event.key === "Enter" && handleAnalyze()}
              />
            </div>
            <Select value={type} onValueChange={value => setType(value as ImpactTargetType)}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder={t("impact.selectType")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">{t("impact.auto")}</SelectItem>
                <SelectItem value="symbol">{t("impact.symbol")}</SelectItem>
                <SelectItem value="file">{t("impact.file")}</SelectItem>
                <SelectItem value="sql_table">{t("impact.sqlTable")}</SelectItem>
                <SelectItem value="sql_field">{t("impact.sqlField")}</SelectItem>
                <SelectItem value="risk">{t("impact.risk")}</SelectItem>
                <SelectItem value="rule">{t("impact.rule")}</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleAnalyze} disabled={impactQuery.isFetching}>
              {impactQuery.isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t("impact.analyze")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {trail.length > 0 && (
        <nav aria-label="追蹤紀錄" className="flex flex-wrap gap-2 text-sm">
          {trail.map((p, i) => (
            <button
              key={i}
              className="text-blue-700"
              onClick={() => {
                setTrail(trail.slice(0, i));
                follow(p);
              }}
            >
              {p.target} →
            </button>
          ))}
          {searchTarget}
        </nav>
      )}
      {impactQuery.isLoading && searchTarget ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      ) : null}

      {impactQuery.error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t("impact.errorTitle")}</AlertTitle>
          <AlertDescription>{impactQuery.error.message}</AlertDescription>
        </Alert>
      ) : null}

      {impactQuery.data ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">{t("impact.target")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{impactQuery.data.target}</div>
                <Badge variant="outline" className="mt-1 capitalize">
                  {impactTargetTypeLabel(impactQuery.data.targetType)}
                </Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">{t("impact.affectedComponents")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{getAffectedComponentCount(impactQuery.data)}</div>
                <p className="mt-1 text-xs text-slate-500">
                  {t("impact.acrossFiles", { count: impactQuery.data.affectedFiles.length })}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">{t("impact.confidence")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{(impactQuery.data.confidence * 100).toFixed(0)}%</div>
                <p className="mt-1 text-xs text-slate-500">{t("impact.deterministicMatch")}</p>
              </CardContent>
            </Card>
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>{t("impact.summary")}</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>{impactQuery.data.summary}</p>
            </AlertDescription>
          </Alert>

          {impactQuery.data.warnings.length > 0 ? (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t("impact.warnings")}</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc pl-4">
                  {impactQuery.data.warnings.map((warning, index) => (
                    <li key={`${warning}-${index}`}>{warning}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          <ImpactGraph
            key={searchType + ":" + searchTarget}
            result={impactQuery.data}
            follow={point => {
              setTrail([...trail, { target: searchTarget, type: searchType }]);
              follow(point);
            }}
          />
        </div>
      ) : null}

      {!searchTarget && !impactQuery.isFetching ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed bg-slate-50/50 py-12 text-center">
          <div className="mb-4 rounded-full bg-slate-100 p-3">
            <Search className="h-6 w-6 text-slate-400" />
          </div>
          <h3 className="text-lg font-medium text-slate-900">{t("impact.startTitle")}</h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">{t("impact.startDescription")}</p>
        </div>
      ) : null}
    </div>
  );
}
