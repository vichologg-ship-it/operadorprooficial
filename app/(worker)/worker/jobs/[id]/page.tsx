import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { signedUrlMap } from "@/lib/storage";
import { waLink } from "@/lib/whatsapp";
import type { JobStatus } from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import { JobNotes, type JobMessage } from "@/components/jobs/job-notes";
import { WorkerStatusButton } from "@/components/worker/worker-status-button";
import { PhotoUpload } from "@/components/worker/photo-upload";
import { AudioUpload } from "@/components/worker/audio-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Trabajo" };

type Photo = {
  id: string;
  storage_path: string;
  kind: "antes" | "despues" | "otra";
  created_at: string;
};

type AudioNote = {
  id: string;
  storage_path: string;
  duration_secs: number | null;
  created_at: string;
};

const KIND_LABEL: Record<Photo["kind"], string> = {
  antes: "Antes",
  despues: "Después",
  otra: "Otra",
};

export default async function WorkerJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireUser();
  const { id } = await params;
  const supabase = await createClient();

  // RLS: si el trabajo no es de este worker (o de su empresa para managers),
  // el query devuelve vacío y cae en notFound.
  const [{ data: jobData }, { data: photosData }, { data: audiosData }, { data: messagesData }] =
    await Promise.all([
      supabase
        .from("jobs")
        .select(
          "id, job_number, title, description, status, address, comuna, scheduled_at, customers(name, phone, address, comuna)"
        )
        .eq("id", id)
        .single(),
      supabase
        .from("job_photos")
        .select("id, storage_path, kind, created_at")
        .eq("job_id", id)
        .order("created_at"),
      supabase
        .from("job_audio_notes")
        .select("id, storage_path, duration_secs, created_at")
        .eq("job_id", id)
        .order("created_at"),
      supabase
        .from("job_messages")
        .select("id, type, body, created_at, profiles(full_name)")
        .eq("job_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  if (!jobData) notFound();
  const job = jobData as unknown as {
    id: string;
    job_number: number;
    title: string;
    description: string | null;
    status: JobStatus;
    address: string | null;
    comuna: string | null;
    scheduled_at: string | null;
    customers: {
      name: string;
      phone: string | null;
      address: string | null;
      comuna: string | null;
    } | null;
  };

  const photos = (photosData ?? []) as Photo[];
  const audios = (audiosData ?? []) as AudioNote[];
  const messages = (messagesData ?? []) as unknown as JobMessage[];

  const [photoUrls, audioUrls] = await Promise.all([
    signedUrlMap(supabase, "job-photos", photos.map((p) => p.storage_path)),
    signedUrlMap(supabase, "job-audios", audios.map((a) => a.storage_path)),
  ]);

  const address = job.address ?? job.customers?.address ?? null;
  const comuna = job.comuna ?? job.customers?.comuna ?? null;
  const fullAddress = address
    ? `${address}${comuna ? `, ${comuna}` : ""}`
    : null;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link
          href="/worker"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Mis trabajos
        </Link>
        <div className="flex items-center gap-2">
          <span className="tabular text-xs text-muted-foreground">
            #{String(job.job_number).padStart(4, "0")}
          </span>
          <JobStatusBadge status={job.status} />
        </div>
        <h1 className="text-xl font-semibold leading-snug">{job.title}</h1>
        {job.description && (
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">
            {job.description}
          </p>
        )}
      </div>

      <Card>
        <CardContent className="space-y-3 pt-5 text-sm">
          <p className="font-medium">{job.customers?.name}</p>
          {fullAddress && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(fullAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-primary"
            >
              <MapPin className="size-4 shrink-0" />
              {fullAddress}
            </a>
          )}
          {job.scheduled_at && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <CalendarClock className="size-4 shrink-0" />
              {formatDateTime(job.scheduled_at)}
            </p>
          )}
          {job.customers?.phone && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                render={<a href={`tel:${job.customers.phone}`} />}
              >
                <Phone className="size-4" />
                Llamar
              </Button>
              <Button
                variant="outline"
                size="sm"
                render={
                  <a
                    href={waLink(job.customers.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <MessageCircle className="size-4 text-ai" />
                WhatsApp
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <WorkerStatusButton jobId={job.id} status={job.status} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera className="size-4 text-muted-foreground" />
            Fotos del trabajo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <a
                  key={p.id}
                  href={photoUrls[p.storage_path]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border"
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
          <PhotoUpload jobId={job.id} companyId={profile.companyId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mic className="size-4 text-muted-foreground" />
            Audio para el reporte
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {audios.length > 0 && (
            <ul className="space-y-2">
              {audios.map((a) => (
                <li key={a.id} className="space-y-1">
                  <audio
                    controls
                    src={audioUrls[a.storage_path]}
                    className="w-full"
                    preload="none"
                  />
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(a.created_at)}
                    {a.duration_secs ? ` · ${a.duration_secs}s` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <AudioUpload jobId={job.id} companyId={profile.companyId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notas</CardTitle>
        </CardHeader>
        <CardContent>
          <JobNotes jobId={job.id} messages={messages} />
        </CardContent>
      </Card>
    </div>
  );
}
