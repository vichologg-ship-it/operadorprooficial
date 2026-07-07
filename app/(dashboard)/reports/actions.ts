"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

const textSchema = z.object({
  final_text: z.string().trim().min(10, "El texto es muy corto").max(10_000),
});

export async function updateReportText(
  reportId: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = textSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ final_text: parsed.data.final_text })
    .eq("id", reportId)
    .select("job_id")
    .single();

  if (error || !data)
    return { ok: false, error: "No se pudo guardar el reporte." };

  revalidatePath(`/jobs/${data.job_id}`);
  revalidatePath("/reports");
  return { ok: true };
}

export async function approveReport(reportId: string): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({
      status: "aprobado",
      approved_by: profile.userId,
      approved_at: new Date().toISOString(),
    })
    .eq("id", reportId)
    .select("job_id")
    .single();

  if (error || !data)
    return { ok: false, error: "No se pudo aprobar el reporte." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "report.approved",
    entity: "reports",
    entityId: reportId,
  });

  revalidatePath(`/jobs/${data.job_id}`);
  revalidatePath("/reports");
  return { ok: true };
}

export async function markReviewSent(
  requestId: string
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("review_requests")
    .update({ status: "enviada", sent_at: new Date().toISOString() })
    .eq("id", requestId)
    .select("job_id")
    .single();

  if (error || !data)
    return { ok: false, error: "No se pudo registrar el envío." };

  revalidatePath(`/jobs/${data.job_id}`);
  return { ok: true };
}
