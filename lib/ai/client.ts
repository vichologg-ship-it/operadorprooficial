import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Modelo por defecto para la capa IA. `claude-opus-4-8` es el default
 * recomendado; si el costo por empresa lo exige, puede bajarse a
 * `claude-sonnet-5` (reportes) sin tocar el resto del código.
 */
export const AI_MODEL = "claude-opus-4-8";

let _anthropic: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (!_anthropic) {
    _anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _anthropic;
}

/** Registra cada llamada IA en ai_logs (service role: RLS no permite insert). */
export async function logAiCall(params: {
  companyId: string;
  userId: string | null;
  feature: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  status?: "ok" | "error";
  error?: string;
}) {
  try {
    const admin = createAdminClient();
    await admin.from("ai_logs").insert({
      company_id: params.companyId,
      user_id: params.userId,
      feature: params.feature,
      model: params.model,
      input_tokens: params.inputTokens ?? 0,
      output_tokens: params.outputTokens ?? 0,
      latency_ms: params.latencyMs ?? null,
      status: params.status ?? "ok",
      error: params.error ?? null,
    });
  } catch {
    // la telemetría nunca rompe la operación principal
  }
}

/** ¿La empresa aún tiene cuota mensual de IA? */
export async function checkMonthlyAiQuota(
  companyId: string
): Promise<{ ok: boolean; used: number; limit: number }> {
  const admin = createAdminClient();

  const { data: settings } = await admin
    .from("company_settings")
    .select("ai_monthly_limit")
    .eq("company_id", companyId)
    .maybeSingle();
  const limit = settings?.ai_monthly_limit ?? 200;

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const { count } = await admin
    .from("ai_logs")
    .select("id", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("status", "ok")
    .gte("created_at", monthStart.toISOString());

  const used = count ?? 0;
  return { ok: used < limit, used, limit };
}
