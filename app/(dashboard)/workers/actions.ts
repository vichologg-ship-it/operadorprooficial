"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { workerSchema, emptyToNull } from "@/lib/validators";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

export async function createWorker(input: unknown): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = workerSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workers")
    .insert({ company_id: profile.companyId, ...emptyToNull(parsed.data) })
    .select("id")
    .single();

  if (error) return { ok: false, error: "No se pudo crear el trabajador." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "worker.created",
    entity: "workers",
    entityId: data.id,
    detail: { name: parsed.data.name },
  });

  revalidatePath("/workers");
  return { ok: true, id: data.id };
}

export async function updateWorker(
  id: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = workerSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("workers")
    .update(emptyToNull(parsed.data))
    .eq("id", id);

  if (error) return { ok: false, error: "No se pudo actualizar el trabajador." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "worker.updated",
    entity: "workers",
    entityId: id,
  });

  revalidatePath("/workers");
  return { ok: true, id };
}
