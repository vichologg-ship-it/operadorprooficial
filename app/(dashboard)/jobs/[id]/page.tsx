import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  FileText,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDateTime } from "@/lib/format";
import { signedUrlMap } from "@/lib/storage";
import { waLink } from "@/lib/whatsapp";
import { PRIORITY_META } from "@/lib/validators";
import { cn } from "@/lib/utils";
import type { JobStatus } from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import { JobStatusSelect } from "@/components/jobs/job-status-select";
import { JobAssignSelect } from "@/components/jobs/job-assign-select";
import { JobNotes, type JobMessage } from "@/components/jobs/job-notes";
import { WhatsAppDialog } from "@/components/jobs/whatsapp-dialog";
import {
  AiReportPanel,
  type ReportData,
} from "@/components/reports/ai-report-panel";
import { ReviewRequestButton } from "@/components/reviews/review-request-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = { title: "Orden de trabajo" };

type JobDetail = {
  id: string;
  job_number: number;
  title: string;
  description: string | null;
  status: JobStatus;
  priority: keyof typeof PRIORITY_META;
  address: string | null;
  comuna: string | null;
  scheduled_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  amount: number | null;
  paid_at: string | null;
  worker_id: string | null;
  created_at: string;
  customers: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    comuna: string | null;
  } | null;
  workers: { name: string } | null;
  services: { name: string } | null;
};

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireManager();
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: jobData },
    { data: messagesData },
    { data: workersData },
    { data: photosData },
    { data: audiosData },
  ] = await Promise.all([
      supabase
        .from("jobs")
        .select(
          "id, job_number, title, description, status, priority, address, comuna, scheduled_at, started_at, finished_at, amount, paid_at, worker_id, created_at, customers(id, name, phone, address, comuna), workers(name), services(name)"
        )
        .eq("id", id)
        .single(),
      supabase
        .from("job_messages")
        .select("id, type, body, created_at, profiles(full_name)")
        .eq("job_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("workers")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("job_photos")
        .select("id, storage_path, kind, created_at")
        .eq("job_id", id)
        .order("created_at"),
      supabase
        .from("job_audio_notes")
        .select("id, storage_path, duration_secs, transcription, created_at")
        .eq("job_id", id)
        .order("created_at"),
    ]);

  const [{ data: reportData }, { count: reviewsSent }] = await Promise.all([
    supabase
      .from("reports")
      .select(
        "id, status, summary, actions, materials_used, issues, recommendations, final_text"
      )
      .eq("job_id", id)
      .maybeSingle(),
    supabase
      .from("review_requests")
      .select("id", { count: "exact", head: true })
      .eq("job_id", id)
      .eq("status", "enviada"),
  ]);
  const report = (reportData as unknown as ReportData) ?? null;

  if (!jobData) notFound();

  const photos = (photosData ?? []) as {
    id: string;
    storage_path: string;
    kind: "antes" | "despues" | "otra";
    created_at: string;
  }[];
  const audios = (audiosData ?? []) as {
    id: string;
    storage_path: string;
    duration_secs: number | null;
    transcription: string | null;
    created_at: string;
  }[];
  const [photoUrls, audioUrls] = await Promise.all([
    signedUrlMap(supabase, "job-photos", photos.map((p) => p.storage_path)),
    signedUrlMap(supabase, "job-audios", audios.map((a) => a.storage_path)),
  ]);
  const KIND_LABEL: Record<string, string> = {
    antes: "Antes",
    despues: "Después",
    otra: "Otra",
  };
  const job = jobData as unknown as JobDetail;
  const messages = (messagesData ?? []) as unknown as JobMessage[];
  const priority = PRIORITY_META[job.priority] ?? PRIORITY_META.normal;
  const address = job.address ?? job.customers?.address ?? null;
  const comuna = job.comuna ?? job.customers?.comuna ?? null;
  const fullAddress = address ? `${address}${comuna ? `, ${comuna}` : ""}` : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Trabajos
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular text-sm text-muted-foreground">
            #{String(job.job_number).padStart(4, "0")}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            {job.title}
          </h1>
          <JobStatusBadge status={job.status} />
          {job.priority !== "normal" && (
            <span className={cn("text-xs font-medium", priority.className)}>
              Prioridad {priority.label.toLowerCase()}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Detalle</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {job.description ? (
                <p className="whitespace-pre-wrap">{job.description}</p>
              ) : (
                <p className="text-muted-foreground">Sin descripción.</p>
              )}
              <Separator />
              <div className="grid gap-3 sm:grid-cols-2">
                {job.services?.name && (
                  <p className="text-muted-foreground">
                    Servicio:{" "}
                    <span className="text-foreground">{job.services.name}</span>
                  </p>
                )}
                {fullAddress && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-4 shrink-0" />
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(fullAddress)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground hover:text-primary"
                    >
                      {fullAddress}
                    </a>
                  </p>
                )}
                <p className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="size-4 shrink-0" />
                  Agendado:{" "}
                  <span className="text-foreground">
                    {formatDateTime(job.scheduled_at)}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Creado:{" "}
                  <span className="text-foreground">
                    {formatDateTime(job.created_at)}
                  </span>
                </p>
                {job.started_at && (
                  <p className="text-muted-foreground">
                    Iniciado:{" "}
                    <span className="text-foreground">
                      {formatDateTime(job.started_at)}
                    </span>
                  </p>
                )}
                {job.finished_at && (
                  <p className="text-muted-foreground">
                    Terminado:{" "}
                    <span className="text-foreground">
                      {formatDateTime(job.finished_at)}
                    </span>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Camera className="size-4 text-muted-foreground" />
                Evidencia de terreno
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {photos.length === 0 && audios.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Aún no hay fotos ni audios. El trabajador los sube desde su
                  panel móvil.
                </p>
              ) : (
                <>
                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                      {photos.map((p) => (
                        <a
                          key={p.id}
                          href={photoUrls[p.storage_path]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative aspect-square overflow-hidden rounded-lg border border-border"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photoUrls[p.storage_path]}
                            alt={`Foto ${KIND_LABEL[p.kind]}`}
                            className="size-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium">
                            {KIND_LABEL[p.kind]}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                  {audios.length > 0 && (
                    <ul className="space-y-3">
                      {audios.map((a) => (
                        <li key={a.id} className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Mic className="size-3.5" />
                            Audio de terreno · {formatDateTime(a.created_at)}
                            {a.duration_secs ? ` · ${a.duration_secs}s` : ""}
                          </div>
                          <audio
                            controls
                            src={audioUrls[a.storage_path]}
                            className="w-full"
                            preload="none"
                          />
                          {a.transcription && (
                            <p className="rounded-lg border border-ai/20 bg-ai/5 p-3 text-sm text-muted-foreground">
                              {a.transcription}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <AiReportPanel
            jobId={job.id}
            report={report}
            hasAudio={audios.length > 0}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Notas internas y actividad
              </CardTitle>
            </CardHeader>
            <CardContent>
              <JobNotes jobId={job.id} messages={messages} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estado</CardTitle>
            </CardHeader>
            <CardContent>
              <JobStatusSelect jobId={job.id} status={job.status} />
            </CardContent>
          </Card>

          {(job.status === "nuevo" || job.status === "por_cotizar") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cotización</CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full"
                  render={<Link href={`/quotes/new?job=${job.id}`} />}
                >
                  <FileText className="size-4" />
                  Crear cotización
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Trabajador asignado</CardTitle>
            </CardHeader>
            <CardContent>
              <JobAssignSelect
                jobId={job.id}
                workerId={job.worker_id}
                workers={workersData ?? []}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Link
                href={`/customers/${job.customers?.id}`}
                className="flex items-center gap-2 font-medium hover:text-primary"
              >
                <User className="size-4 text-muted-foreground" />
                {job.customers?.name ?? "Sin cliente"}
              </Link>
              {job.customers?.phone && (
                <>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="size-4" />
                    {job.customers.phone}
                  </p>
                  <div className="grid gap-2">
                    <WhatsAppDialog
                      jobId={job.id}
                      phone={job.customers.phone}
                      trigger={
                        <Button
                          size="sm"
                          className="w-full bg-ai text-ai-foreground hover:bg-ai/85"
                        >
                          <MessageCircle className="size-4" />
                          Mensaje con IA
                        </Button>
                      }
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      render={
                        <a
                          href={waLink(job.customers.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <MessageCircle className="size-4" />
                      Abrir WhatsApp
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {(job.status === "terminado" || job.status === "cobrado") && (
            <Card className="border-amber-500/25">
              <CardHeader>
                <CardTitle className="text-base">Reseña Google</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <ReviewRequestButton
                  jobId={job.id}
                  phone={job.customers?.phone ?? null}
                  alreadySent={(reviewsSent ?? 0) > 0}
                />
                {(reviewsSent ?? 0) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Ya se envió {reviewsSent} solicitud
                    {(reviewsSent ?? 0) > 1 ? "es" : ""}.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cobro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              <p className="tabular text-2xl font-semibold">
                {formatCLP(job.amount)}
              </p>
              <p className="text-xs text-muted-foreground">
                {job.paid_at
                  ? `Pagado el ${formatDateTime(job.paid_at)}`
                  : "Pendiente de pago"}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
