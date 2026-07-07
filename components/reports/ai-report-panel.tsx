"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  approveReport,
  updateReportText,
} from "@/app/(dashboard)/reports/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
  Wrench,
} from "lucide-react";

export type ReportData = {
  id: string;
  status: string;
  summary: string | null;
  actions: string[];
  materials_used: { nombre: string; cantidad: string; unidad: string }[];
  issues: string[];
  recommendations: string[];
  final_text: string | null;
};

export function AiReportPanel({
  jobId,
  report,
  hasAudio,
}: {
  jobId: string;
  report: ReportData | null;
  hasAudio: boolean;
}) {
  const router = useRouter();
  const [generating, setGenerating] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [text, setText] = useState(report?.final_text ?? "");
  const [pending, startTransition] = useTransition();

  async function generate() {
    setGenerating(true);
    setMissing([]);
    try {
      const res = await fetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al generar.");
      toast.success("Reporte generado con IA");
      setMissing(data.datosFaltantes ?? []);
      setText(data.report?.texto_reporte_final ?? "");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al generar.");
    } finally {
      setGenerating(false);
    }
  }

  function saveText() {
    if (!report) return;
    startTransition(async () => {
      const res = await updateReportText(report.id, { final_text: text });
      if (res.ok) toast.success("Reporte guardado");
      else toast.error(res.error);
    });
  }

  function approve() {
    if (!report) return;
    startTransition(async () => {
      const res = await approveReport(report.id);
      if (res.ok) {
        toast.success("Reporte aprobado");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Card className="border-ai/25">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="size-4 text-ai" />
          Reporte con IA
          {report && (
            <Badge
              variant="outline"
              className={
                report.status === "aprobado" || report.status === "enviado"
                  ? "border-ai/30 bg-ai/10 text-ai"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400"
              }
            >
              {report.status === "aprobado"
                ? "Aprobado"
                : report.status === "enviado"
                  ? "Enviado"
                  : "Borrador"}
            </Badge>
          )}
        </CardTitle>
        {report && (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={generate}
              disabled={generating}
            >
              {generating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              Regenerar
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/api/reports/${report.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <Download className="size-3.5" />
              PDF
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!report ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Sparkles className="size-8 text-ai/40" />
            <p className="max-w-sm text-sm text-muted-foreground">
              {hasAudio
                ? "Hay audio de terreno listo. La IA lo transcribe y lo convierte en un reporte profesional para el cliente."
                : "Cuando el técnico suba su audio desde terreno, la IA podrá generar el reporte profesional."}
            </p>
            <Button
              onClick={generate}
              disabled={generating || !hasAudio}
              className="bg-ai text-ai-foreground hover:bg-ai/85"
            >
              {generating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Generando reporte…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Generar reporte con IA
                </>
              )}
            </Button>
          </div>
        ) : (
          <>
            {missing.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-amber-400">
                  <AlertTriangle className="size-4" />
                  La IA detectó datos faltantes
                </p>
                <ul className="mt-1.5 list-inside list-disc text-muted-foreground">
                  {missing.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {report.summary && (
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Resumen técnico
                </p>
                <p className="text-sm">{report.summary}</p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {report.actions.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Trabajos realizados
                  </p>
                  <ul className="space-y-1 text-sm">
                    {report.actions.map((a, i) => (
                      <li key={i} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-ai" />
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {report.materials_used.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Materiales
                  </p>
                  <ul className="space-y-1 text-sm">
                    {report.materials_used.map((m, i) => (
                      <li key={i} className="flex gap-2">
                        <Wrench className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        {m.nombre}
                        {m.cantidad ? ` · ${m.cantidad} ${m.unidad}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {(report.issues.length > 0 ||
              report.recommendations.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {report.issues.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Observaciones
                    </p>
                    <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                      {report.issues.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {report.recommendations.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Recomendaciones
                    </p>
                    <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                      {report.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <Separator />

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Informe para el cliente (editable)
              </p>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={7}
                className="text-sm"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={saveText}
                  disabled={pending || text === (report.final_text ?? "")}
                >
                  Guardar cambios
                </Button>
                {report.status !== "aprobado" &&
                  report.status !== "enviado" && (
                    <Button
                      size="sm"
                      onClick={approve}
                      disabled={pending}
                      className="bg-ai text-ai-foreground hover:bg-ai/85"
                    >
                      <CheckCircle2 className="size-4" />
                      Aprobar reporte
                    </Button>
                  )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
