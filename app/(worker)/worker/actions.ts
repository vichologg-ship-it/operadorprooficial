"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { jobStatusSchema } from "@/lib/validators";
import { JOB_STATUS_META, type JobStatus } from "@/types";
import { z } from "zod";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

/** Transiciones permitidas desde terreno. Todo lo demás lo maneja la oficina. */
const WORKER_TRANSITIONS: Partial<Record<JobStatus, JobStatus[]>> = {
  asignado: ["en_camino", "en_proceso"],
  en_camino: ["en_proceso"],
  en_proceso: ["terminado"],
};

function revalidateJobEverywhere(jobId: string) {
  revalidatePath("/worker");
  revalidatePath(`/worker/jobs/${jobId}`);
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/dashboard");
}

export async function workerUpdateStatus(
  jobId: string,
  status: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };

  const parsed = jobStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido." };
  const newStatus = parsed.data as JobStatus;

  const supabase = await createClient();
  // RLS: un worker solo puede leer/editar sus trabajos asignados.
  const { data: job } = await supabase
    .from("jobs")
    .select("status, started_at, finished_at")
    .eq("id", jobId)
    .single();

  if (!job) return { ok: false, error: "Trabajo no encontrado." };

  const allowed = WORKER_TRANSITIONS[job.status as JobStatus] ?? [];
  if (!allowed.includes(newStatus))
    return { ok: false, error: "Ese cambio de estado no está permitido." };

  const updates: Record<string, unknown> = { status: newStatus };
  if (newStatus === "en_proceso" && !job.started_at)
    updates.started_at = new Date().toISOString();
  if (newStatus === "terminado" && !job.finished_at)
    updates.finished_at = new Date().toISOString();

  const { error } = await supabase.from("jobs").update(updates).eq("id", jobId);
  if (error) return { ok: false, error: "No se pudo cambiar el estado." };

  const oldLabel = JOB_STATUS_META[job.status as JobStatus]?.label ?? job.status;
  const newLabel = JOB_STATUS_META[newStatus].label;

  await supabase.from("job_messages").insert({
    company_id: profile.companyId,
    job_id: jobId,
    author_id: profile.userId,
    type: "sistema",
    body: `${profile.fullName} cambió el estado desde terreno: ${oldLabel} → ${newLabel}.`,
  });

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "job.status_changed",
    entity: "jobs",
    entityId: jobId,
    detail: { from: job.status, to: newStatus, source: "terreno" },
  });

  revalidateJobEverywhere(jobId);
  return { ok: true, id: jobId };
}

const photoSchema = z.object({
  storagePath: z.string().min(10).max(300),
  kind: z.enum(["antes", "despues", "otra"]),
  caption: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function registerJobPhoto(
  jobId: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };

  const parsed = photoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos de foto inválidos." };

  // El path DEBE colgar de la empresa y el trabajo correctos.
  if (!parsed.data.storagePath.startsWith(`${profile.companyId}/${jobId}/`))
    return { ok: false, error: "Ruta de archivo inválida." };

  const supabase = await createClient();
  const { error } = await supabase.from("job_photos").insert({
    company_id: profile.companyId,
    job_id: jobId,
    storage_path: parsed.data.storagePath,
    kind: parsed.data.kind,
    caption: parsed.data.caption || null,
    uploaded_by: profile.userId,
  });

  if (error) return { ok: false, error: "No se pudo registrar la foto." };

  revalidateJobEverywhere(jobId);
  return { ok: true };
}

const audioSchema = z.object({
  storagePath: z.string().min(10).max(300),
  durationSecs: z.number().int().min(0).max(60 * 30).nullable(),
});

export async function registerJobAudio(
  jobId: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };

  const parsed = audioSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos de audio inválidos." };

  if (!parsed.data.storagePath.startsWith(`${profile.companyId}/${jobId}/`))
    return { ok: false, error: "Ruta de archivo inválida." };

  const supabase = await createClient();
  const { error } = await supabase.from("job_audio_notes").insert({
    company_id: profile.companyId,
    job_id: jobId,
    storage_path: parsed.data.storagePath,
    duration_secs: parsed.data.durationSecs,
    uploaded_by: profile.userId,
  });

  if (error) return { ok: false, error: "No se pudo registrar el audio." };

  revalidateJobEverywhere(jobId);
  return { ok: true };
}
