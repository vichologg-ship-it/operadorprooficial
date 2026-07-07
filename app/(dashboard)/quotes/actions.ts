"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { quoteSchema, quoteStatusSchema } from "@/lib/validators";
import type { QuoteStatus } from "@/types";
import type { ActionResult } from "@/app/(dashboard)/customers/actions";

export async function createQuote(input: unknown): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const { customer_id, job_id, notes, valid_days, items } = parsed.data;

  const supabase = await createClient();

  // Tasa de IVA de la empresa (19% por defecto)
  const { data: settings } = await supabase
    .from("company_settings")
    .select("tax_rate")
    .eq("company_id", profile.companyId)
    .maybeSingle();
  const taxRate = Number(settings?.tax_rate ?? 19);

  const subtotal = Math.round(
    items.reduce((sum, it) => sum + it.quantity * it.unit_price, 0)
  );
  const tax = Math.round((subtotal * taxRate) / 100);
  const total = subtotal + tax;

  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + valid_days);

  const { data: quote, error } = await supabase
    .from("quotes")
    .insert({
      company_id: profile.companyId,
      customer_id,
      job_id: job_id || null,
      status: "borrador",
      subtotal,
      tax,
      total,
      valid_until: validUntil.toISOString().slice(0, 10),
      notes: notes || null,
      created_by: profile.userId,
    })
    .select("id, quote_number")
    .single();

  if (error || !quote)
    return { ok: false, error: "No se pudo crear la cotización." };

  const { error: itemsError } = await supabase.from("quote_items").insert(
    items.map((it, i) => ({
      company_id: profile.companyId,
      quote_id: quote.id,
      description: it.description,
      quantity: it.quantity,
      unit_price: it.unit_price,
      total: Math.round(it.quantity * it.unit_price),
      position: i + 1,
    }))
  );
  if (itemsError) {
    await supabase.from("quotes").delete().eq("id", quote.id);
    return { ok: false, error: "No se pudieron guardar los ítems." };
  }

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "quote.created",
    entity: "quotes",
    entityId: quote.id,
    detail: { quote_number: quote.quote_number, total },
  });

  revalidatePath("/quotes");
  if (job_id) revalidatePath(`/jobs/${job_id}`);
  return { ok: true, id: quote.id };
}

export async function changeQuoteStatus(
  quoteId: string,
  status: unknown
): Promise<ActionResult> {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return { ok: false, error: "No autorizado." };

  const parsed = quoteStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido." };
  const newStatus = parsed.data as QuoteStatus;

  const supabase = await createClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("id, status, job_id, total, sent_at")
    .eq("id", quoteId)
    .single();
  if (!quote) return { ok: false, error: "Cotización no encontrada." };
  if (quote.status === newStatus) return { ok: true, id: quoteId };

  const updates: Record<string, unknown> = { status: newStatus };
  if (newStatus === "enviada" && !quote.sent_at)
    updates.sent_at = new Date().toISOString();
  if (newStatus === "aceptada" || newStatus === "rechazada")
    updates.answered_at = new Date().toISOString();

  const { error } = await supabase
    .from("quotes")
    .update(updates)
    .eq("id", quoteId);
  if (error) return { ok: false, error: "No se pudo cambiar el estado." };

  // Sincroniza la orden vinculada con el ciclo comercial
  if (quote.job_id) {
    const { data: job } = await supabase
      .from("jobs")
      .select("status")
      .eq("id", quote.job_id)
      .single();

    if (job) {
      const jobUpdates: Record<string, unknown> = {};
      if (
        newStatus === "enviada" &&
        ["nuevo", "por_cotizar"].includes(job.status)
      ) {
        jobUpdates.status = "cotizado";
      }
      if (
        newStatus === "aceptada" &&
        ["nuevo", "por_cotizar", "cotizado"].includes(job.status)
      ) {
        jobUpdates.status = "aceptado";
        jobUpdates.amount = quote.total;
      }
      if (Object.keys(jobUpdates).length > 0) {
        await supabase.from("jobs").update(jobUpdates).eq("id", quote.job_id);
        await supabase.from("job_messages").insert({
          company_id: profile.companyId,
          job_id: quote.job_id,
          author_id: profile.userId,
          type: "sistema",
          body:
            newStatus === "aceptada"
              ? `Cotización aceptada: la orden pasa a "Aceptado" con monto actualizado.`
              : `Cotización enviada al cliente: la orden pasa a "Cotizado".`,
        });
        revalidatePath(`/jobs/${quote.job_id}`);
      }
    }
  }

  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "quote.status_changed",
    entity: "quotes",
    entityId: quoteId,
    detail: { from: quote.status, to: newStatus },
  });

  revalidatePath("/quotes");
  revalidatePath(`/quotes/${quoteId}`);
  revalidatePath("/dashboard");
  return { ok: true, id: quoteId };
}
