"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { customerSchema, emptyToNull } from "@/lib/validators";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export async function createCustomer(input: unknown): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = customerSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({
      company_id: profile.companyId,
      created_by: profile.userId,
      ...emptyToNull(parsed.data),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: "No se pudo crear el cliente." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "customer.created",
    entity: "customers",
    entityId: data.id,
    detail: { name: parsed.data.name },
  });

  revalidatePath("/customers");
  return { ok: true, id: data.id };
}

export async function updateCustomer(
  id: string,
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = customerSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update(emptyToNull(parsed.data))
    .eq("id", id);

  if (error) return { ok: false, error: "No se pudo actualizar el cliente." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "customer.updated",
    entity: "customers",
    entityId: id,
  });

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  return { ok: true, id };
}
