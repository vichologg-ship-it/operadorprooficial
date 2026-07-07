import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  JOB_STATUSES,
  JOB_STATUS_META,
  type JobStatus,
} from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Trabajos" };

type JobRow = {
  id: string;
  job_number: number;
  title: string;
  status: JobStatus;
  scheduled_at: string | null;
  amount: number | null;
  created_at: string;
  customers: { name: string } | null;
  workers: { name: string } | null;
};

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireManager();
  const { status } = await searchParams;
  const activeFilter = JOB_STATUSES.includes(status as JobStatus)
    ? (status as JobStatus)
    : null;

  const supabase = await createClient();
  let query = supabase
    .from("jobs")
    .select(
      "id, job_number, title, status, scheduled_at, amount, created_at, customers(name), workers(name)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (activeFilter) query = query.eq("status", activeFilter);

  const { data } = await query;
  const jobs = (data ?? []) as unknown as JobRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Trabajos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {jobs.length} orden{jobs.length !== 1 ? "es" : ""}
            {activeFilter
              ? ` en "${JOB_STATUS_META[activeFilter].label}"`
              : " en total"}
          </p>
        </div>
        <Button render={<Link href="/jobs/new" />}>
          <Plus className="size-4" />
          Nueva orden
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link
          href="/jobs"
          className={cn(
            "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            !activeFilter
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-border text-muted-foreground hover:text-foreground"
          )}
        >
          Todos
        </Link>
        {JOB_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/jobs?status=${s}`}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeFilter === s
                ? JOB_STATUS_META[s].className
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {JOB_STATUS_META[s].label}
          </Link>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {jobs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <ClipboardList className="size-9 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {activeFilter
                  ? "No hay trabajos en este estado."
                  : "Aún no hay trabajos. Crea la primera orden."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Trabajo</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Trabajador
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    Agendado
                  </TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Monto
                  </TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="tabular text-xs text-muted-foreground">
                      <Link href={`/jobs/${job.id}`} className="block">
                        {String(job.job_number).padStart(4, "0")}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-70">
                      <Link href={`/jobs/${job.id}`} className="block">
                        <p className="truncate font-medium hover:text-primary">
                          {job.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {job.customers?.name ?? "Sin cliente"}
                        </p>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {job.workers?.name ?? "—"}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {formatDate(job.scheduled_at)}
                    </TableCell>
                    <TableCell className="tabular hidden text-right sm:table-cell">
                      {formatCLP(job.amount)}
                    </TableCell>
                    <TableCell>
                      <JobStatusBadge status={job.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
