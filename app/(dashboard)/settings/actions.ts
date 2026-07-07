"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { emptyToNull } from "@/lib/validators";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

const settingsSchema = z.object({
  // Empresa
  name: z.string().trim().min(2, "El nombre es muy corto").max(120),
  rut: z.string().trim().max(20).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Correo inválido")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  // Configuración
  whatsapp_phone: z.string().trim().max(25).optional().or(z.literal("")),
  google_review_url: z
    .string()
    .trim()
    .url("Debe ser un link válido (https://...)")
    .max(300)
    .optional()
    .or(z.literal("")),
  quote_terms: z.string().trim().max(2000).optional().or(z.literal("")),
  quote_validity_days: z.coerce.number().int().min(1).max(120),
  tax_rate: z.coerce.number().min(0).max(50),
});

export async function updateCompanySettings(
  input: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };
  if (profile.role !== "owner")
    return { ok: false, error: "Solo el dueño puede cambiar la configuración." };

  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  const { name, rut, phone, email, address, ...settings } = parsed.data;
  const supabase = await createClient();

  const { error: companyError } = await supabase
    .from("companies")
    .update(emptyToNull({ name, rut, phone, email, address }))
    .eq("id", profile.companyId);
  if (companyError)
    return { ok: false, error: "No se pudo guardar la empresa." };

  const { data: existing } = await supabase
    .from("company_settings")
    .select("id")
    .eq("company_id", profile.companyId)
    .maybeSingle();

  const settingsRow = emptyToNull({
    whatsapp_phone: settings.whatsapp_phone,
    google_review_url: settings.google_review_url,
    quote_terms: settings.quote_terms,
    quote_validity_days: settings.quote_validity_days,
    tax_rate: settings.tax_rate,
  });

  const { error: settingsError } = existing
    ? await supabase
        .from("company_settings")
        .update(settingsRow)
        .eq("company_id", profile.companyId)
    : await supabase
        .from("company_settings")
        .insert({ company_id: profile.companyId, ...settingsRow });

  if (settingsError)
    return { ok: false, error: "No se pudo guardar la configuración." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "settings.updated",
    entity: "company_settings",
  });

  revalidatePath("/settings");
  return { ok: true };
}

export async function toggleProfileActive(
  profileId: string,
  active: boolean
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };
  if (profile.role !== "owner")
    return { ok: false, error: "Solo el dueño puede gestionar el equipo." };
  if (profileId === profile.userId)
    return { ok: false, error: "No puedes desactivar tu propia cuenta." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: active })
    .eq("id", profileId);
  if (error) return { ok: false, error: "No se pudo actualizar el acceso." };

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: active ? "team.reactivated" : "team.deactivated",
    entity: "profiles",
    entityId: profileId,
  });

  revalidatePath("/settings");
  return { ok: true };
}

/** Carga datos de ejemplo para demos a prospectos (solo empresa vacía). */
export async function loadDemoData(): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "No autorizado." };
  if (profile.role !== "owner")
    return { ok: false, error: "Solo el dueño puede cargar datos de ejemplo." };

  const supabase = await createClient();

  const { count } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0)
    return {
      ok: false,
      error: "La empresa ya tiene clientes; los datos de ejemplo son solo para partir de cero.",
    };

  const cid = profile.companyId;

  const { data: workers } = await supabase
    .from("workers")
    .insert([
      { company_id: cid, name: "Pedro Soto", phone: "+56 9 1111 2222", specialty: "gasfiteria" },
      { company_id: cid, name: "Carla Muñoz", phone: "+56 9 3333 4444", specialty: "electricidad" },
    ])
    .select("id");

  await supabase.from("services").insert([
    { company_id: cid, name: "Visita técnica y diagnóstico", category: "otro", base_price: 25000, unit: "servicio" },
    { company_id: cid, name: "Reparación de fuga de agua", category: "gasfiteria", base_price: 40000, unit: "servicio" },
    { company_id: cid, name: "Instalación de enchufes", category: "electricidad", base_price: 25000, unit: "unidad" },
  ]);

  const { data: customers } = await supabase
    .from("customers")
    .insert([
      { company_id: cid, name: "María Ejemplo", phone: "+56 9 5550 0001", address: "Calle Demo 123", comuna: "Santiago", customer_type: "persona", created_by: profile.userId },
      { company_id: cid, name: "Edificio Las Torres (demo)", phone: "+56 9 5550 0002", address: "Av. Ejemplo 890", comuna: "Providencia", customer_type: "edificio", created_by: profile.userId },
      { company_id: cid, name: "Café Central (demo)", phone: "+56 9 5550 0003", address: "Plaza Demo 45", comuna: "Santiago", customer_type: "empresa", created_by: profile.userId },
    ])
    .select("id");

  if (!customers || customers.length < 3 || !workers || workers.length < 2)
    return { ok: false, error: "No se pudieron crear los datos de ejemplo." };

  await supabase.from("jobs").insert([
    { company_id: cid, customer_id: customers[0].id, title: "Fuga bajo el lavaplatos", description: "Goteo constante, cliente disponible por las mañanas.", status: "nuevo", priority: "alta", address: "Calle Demo 123", comuna: "Santiago", created_by: profile.userId },
    { company_id: cid, customer_id: customers[1].id, worker_id: workers[1].id, title: "Cambio de automáticos sala común", description: "Tablero del piso 1, se corta la luz al encender hervidor.", status: "asignado", priority: "normal", address: "Av. Ejemplo 890", comuna: "Providencia", scheduled_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(), amount: 95000, created_by: profile.userId },
    { company_id: cid, customer_id: customers[2].id, worker_id: workers[0].id, title: "Mantención de llaves de baño", description: "Dos baños del local, llaves goteando.", status: "cobrado", priority: "normal", address: "Plaza Demo 45", comuna: "Santiago", amount: 60000, finished_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(), paid_at: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(), created_by: profile.userId },
  ]);

  await logAudit(supabase, {
    companyId: cid,
    actorId: profile.userId,
    action: "settings.updated",
    entity: "company_settings",
    detail: { demo_data: true },
  });

  revalidatePath("/dashboard");
  revalidatePath("/customers");
  revalidatePath("/jobs");
  revalidatePath("/workers");
  return { ok: true };
}
