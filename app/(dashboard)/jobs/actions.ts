"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import {
  jobSchema,
  jobStatusSchema,
  noteSchema,
  emptyToNull,
} from "@/lib/validators";
import { JOB_STATUS_META, type JobStatus } from "@/types";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

function revalidateJob(id: string) {
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${id}`);
  revalidatePath("/dashboard");
}

export async function createJob(input: unknown): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = jobSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const { amount, scheduled_at, worker_id, ...rest } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .insert({
      company_id: profile.companyId,
      created_by: profile.userId,
      ...emptyToNull(rest),
      worker_id: worker_id || null,
      amount: amount === "" || amount == null ? null : amount,
      scheduled_at: scheduled_at ? new Date(scheduled_at).toISOString() : null,
      status: worker_id ? "asignado" : "nuevo",
    })
    .select("id, job_number")
    .single();

  if (error) return { ok: false, error: "No se pudo crear la orden." };

  await supabase.from("job_messages").insert({
    company_id: profile.companyId,
    job_id: data.id,
    author_id: profile.userId,
    type: "sistema",
    body: `Orden creada por ${profile.fullName}.`,
  });

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "job.created",
    entity: "jobs",
    entityId: data.id,
    detail: { title: parsed.data.title, job_number: data.job_number },
  });

  revalidateJob(data.id);
  return { ok: true, id: data.id };
}

export async function changeJobStatus(
  jobId: string,
  status: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = jobStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido." };
  const newStatus = parsed.data as JobStatus;

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("status, started_at, finished_at, paid_at")
    .eq("id", jobId)
    .single();

  if (!job) return { ok: false, error: "Orden no encontrada." };
  if (job.status === newStatus) return { ok: true, id: jobId };

  const updates: Record<string, unknown> = { status: newStatus };
  if (newStatus === "en_proceso" && !job.started_at)
    updates.started_at = new Date().toISOString();
  if ((newStatus === "terminado" || newStatus === "cobrado") && !job.finished_at)
    updates.finished_at = new Date().toISOString();
  if (newStatus === "cobrado" && !job.paid_at)
    updates.paid_at = new Date().toISOString();

  const { error } = await supabase.from("jobs").update(updates).eq("id", jobId);
  if (error) return { ok: false, error: "No se pudo cambiar el estado." };

  const oldLabel = JOB_STATUS_META[job.status as JobStatus]?.label ?? job.status;
  const newLabel = JOB_STATUS_META[newStatus].label;

  await supabase.from("job_messages").insert({
    company_id: profile.companyId,
    job_id: jobId,
    author_id: profile.userId,
    type: "sistema",
    body: `${profile.fullName} cambió el estado: ${oldLabel} → ${newLabel}.`,
  });

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "job.status_changed",
    entity: "jobs",
    entityId: jobId,
    detail: { from: job.status, to: newStatus },
  });

  revalidateJob(jobId);
  return { ok: true, id: jobId };
}

export async function assignWorker(
  jobId: string,
  workerId: string | null
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("status")
    .eq("id", jobId)
    .single();
  if (!job) return { ok: false, error: "Orden no encontrada." };

  let workerName: string | null = null;
  if (workerId) {
    const { data: worker } = await supabase
      .from("workers")
      .select("name")
      .eq("id", workerId)
      .single();
    if (!worker) return { ok: false, error: "Trabajador no encontrado." };
    workerName = worker.name;
  }

  const updates: Record<string, unknown> = { worker_id: workerId };
  // Si la orden estaba lista para partir, asignar la mueve a "asignado".
  if (workerId && (job.status === "nuevo" || job.status === "aceptado"))
    updates.status = "asignado";

  const { error } = await supabase.from("jobs").update(updates).eq("id", jobId);
  if (error) return { ok: false, error: "No se pudo asignar." };

  await supabase.from("job_messages").insert({
    company_id: profile.companyId,
    job_id: jobId,
    author_id: profile.userId,
    type: "sistema",
    body: workerId
      ? `${profile.fullName} asignó el trabajo a ${workerName}.`
      : `${profile.fullName} quitó la asignación del trabajo.`,
  });

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "job.assigned",
    entity: "jobs",
    entityId: jobId,
    detail: { worker_id: workerId, worker_name: workerName },
  });

  revalidateJob(jobId);
  return { ok: true, id: jobId };
}

export async function addJobNote(
  jobId: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };

  const parsed = noteSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("job_messages").insert({
    company_id: profile.companyId,
    job_id: jobId,
    author_id: profile.userId,
    type: "nota",
    body: parsed.data.body,
  });

  if (error) return { ok: false, error: "No se pudo guardar la nota." };

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath(`/worker/jobs/${jobId}`);
  return { ok: true };
}
