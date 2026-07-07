import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronRight, MapPin, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { JobStatus } from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Mis trabajos" };

type WorkerJob = {
  id: string;
  job_number: number;
  title: string;
  status: JobStatus;
  address: string | null;
  comuna: string | null;
  scheduled_at: string | null;
  customers: { name: string } | null;
};

export default async function WorkerHomePage() {
  const profile = await requireUser();
  const supabase = await createClient();

  // RLS ya limita jobs a los asignados al worker autenticado.
  const { data } = await supabase
    .from("jobs")
    .select(
      "id, job_number, title, status, address, comuna, scheduled_at, customers(name)"
    )
    .in("status", ["asignado", "en_camino", "en_proceso"])
    .order("scheduled_at", { ascending: true, nullsFirst: false });

  const jobs = (data ?? []) as unknown as WorkerJob[];
  const firstName = profile.fullName.split(" ")[0];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Hola, {firstName} 👋
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {jobs.length === 0
            ? "No tienes trabajos pendientes."
            : `Tienes ${jobs.length} trabajo${jobs.length > 1 ? "s" : ""} pendiente${jobs.length > 1 ? "s" : ""}.`}
        </p>
      </div>

      {jobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Wrench className="size-9 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Cuando te asignen un trabajo, aparecerá aquí.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link href={`/worker/jobs/${job.id}`}>
                <Card className="transition-colors active:bg-secondary/60">
                  <CardContent className="flex items-center gap-3 py-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="tabular text-xs text-muted-foreground">
                          #{String(job.job_number).padStart(4, "0")}
                        </span>
                        <JobStatusBadge status={job.status} />
                      </div>
                      <p className="truncate font-medium">{job.title}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {job.customers?.name}
                      </p>
                      {job.address && (
                        <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                          <MapPin className="size-3 shrink-0" />
                          {job.address}
                          {job.comuna ? `, ${job.comuna}` : ""}
                        </p>
                      )}
                      {job.scheduled_at && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarClock className="size-3 shrink-0" />
                          {formatDateTime(job.scheduled_at)}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground/50" />
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
