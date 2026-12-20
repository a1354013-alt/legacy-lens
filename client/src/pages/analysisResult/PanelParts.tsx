import type { ReactNode } from "react";
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
export function MetricCard({
  title,
  value,
  emphasis,
}: {
  title: string;
  value: number;
  emphasis?: "danger" | "default";
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-slate-600">
      <span>{title}</span>
      <strong className={emphasis === "danger" ? "text-red-700" : "text-slate-950"}>{value}</strong>
    </div>
  );
}
export function FilterCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
