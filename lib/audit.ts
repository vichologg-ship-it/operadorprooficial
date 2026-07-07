import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Registra una acción sensible en audit_logs. Nunca lanza: la auditoría
 * no debe romper la operación principal.
 */
export async function logAudit(
  supabase: SupabaseClient,
  params: {
    companyId: string;
    actorId: string;
    action: string;
    entity: string;
    entityId?: string;
    detail?: Record<string, unknown>;
  }
) {
  try {
    await supabase.from("audit_logs").insert({
      company_id: params.companyId,
      actor_id: params.actorId,
      action: params.action,
      entity: params.entity,
      entity_id: params.entityId ?? null,
      detail: params.detail ?? {},
    });
  } catch {
    // silencioso a propósito
  }
}
