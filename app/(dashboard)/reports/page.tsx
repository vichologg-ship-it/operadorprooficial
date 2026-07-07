import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileBarChart2, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Reportes" };

const STATUS_META: Record<string, { label: string; className: string }> = {
  borrador: {
    label: "Borrador",
    className: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  },
  generado: {
    label: "Generado",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  },
  aprobado: {
    label: "Aprobado",
    className: "border-ai/30 bg-ai/10 text-ai",
  },
  enviado: {
    label: "Enviado",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  },
};

type ReportRow = {
  id: string;
  status: string;
  summary: string | null;
  created_at: string;
  jobs: {
    id: string;
    job_number: number;
    title: string;
    customers: { name: string } | null;
  } | null;
};

export default async function ReportsPage() {
  await requireManager();
  const supabase = await createClient();

  const { data } = await supabase
    .from("reports")
    .select(
      "id, status, summary, created_at, jobs(id, job_number, title, customers(name))"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  const reports = (data ?? []) as unknown as ReportRow[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reportes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Todos los reportes generados con IA, listos para enviar al cliente.
        </p>
      </div>

      {reports.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <FileBarChart2 className="size-9 text-muted-foreground/40" />
            <p className="max-w-md text-sm text-muted-foreground">
              Aún no hay reportes. Entra a un trabajo con audio de terreno y
              usa{" "}
              <span className="inline-flex items-center gap-1 text-ai">
                <Sparkles className="size-3.5" />
                Generar reporte con IA
              </span>
              .
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {reports.map((r) => {
                const meta = STATUS_META[r.status] ?? STATUS_META.borrador;
                return (
                  <li
                    key={r.id}
                    className="flex items-center gap-4 px-4 py-3"
                  >
                    <span className="tabular w-14 shrink-0 text-xs text-muted-foreground">
                      #{String(r.jobs?.job_number ?? 0).padStart(4, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/jobs/${r.jobs?.id}`}
                        className="block truncate text-sm font-medium hover:text-primary"
                      >
                        {r.jobs?.title ?? "Trabajo"}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.jobs?.customers?.name ?? "Cliente"} ·{" "}
                        {formatDate(r.created_at)}
                      </p>
                    </div>
                    <Badge variant="outline" className={meta.className}>
                      {meta.label}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Descargar PDF"
                      render={
                        <a
                          href={`/api/reports/${r.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <Download className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
