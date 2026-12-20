import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { t } from "@/locales";
import { FileText } from "lucide-react";
import type { PanelProps } from "./Workspace";
export function Documents({ model }: PanelProps) {
  const { report } = model;
  return (
    <TabsContent value="documents" className="grid gap-4 lg:grid-cols-2">
      <DocumentCard
        title="FLOW.md"
        description={t("analysis.documents.flow")}
        content={renderDocumentPreview(report?.flowMarkdown)}
      />
      <DocumentCard
        title="DATA_DEPENDENCY.md"
        description={t("analysis.documents.dataDependency")}
        content={renderDocumentPreview(report?.dataDependencyMarkdown)}
      />
      <DocumentCard
        title="RISKS.md"
        description={t("analysis.documents.risks")}
        content={renderDocumentPreview(report?.risksMarkdown)}
      />
      <DocumentCard
        title="RULES.yaml"
        description={t("analysis.documents.rules")}
        content={renderDocumentPreview(report?.rulesYaml)}
      />
    </TabsContent>
  );
}
export function renderDocumentPreview(content: string | null | undefined) {
  if (!content) {
    return t("analysis.empty.noDocument");
  }

  return content.split("\n").slice(0, 12).join("\n");
}

function DocumentCard({ title, description, content }: { title: string; description: string; content: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileText className="size-4" />
          <CardTitle className="text-lg">{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs leading-6 text-slate-100">{content}</pre>
      </CardContent>
    </Card>
  );
}
