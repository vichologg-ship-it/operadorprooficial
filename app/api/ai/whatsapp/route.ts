import { NextResponse } from "next/server";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  AI_MODEL,
  checkMonthlyAiQuota,
  getAnthropic,
  logAiCall,
} from "@/lib/ai/client";
import { WHATSAPP_SYSTEM } from "@/lib/ai/prompts";
import { aiMessageSchema, WHATSAPP_KINDS } from "@/lib/ai/schemas";
import { formatCLP, formatDateTime } from "@/lib/format";

const bodySchema = z.object({
  jobId: z.string().uuid(),
  kind: z.enum(WHATSAPP_KINDS),
});

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`whatsapp:${profile.userId}`, 10, 60_000);
  if (!rl.ok)
    return NextResponse.json(
      { error: `Demasiadas solicitudes. Intenta en ${rl.retryAfterSecs}s.` },
      { status: 429 }
    );

  const quota = await checkMonthlyAiQuota(profile.companyId);
  if (!quota.ok)
    return NextResponse.json(
      { error: `Límite mensual de IA alcanzado (${quota.limit}).` },
      { status: 429 }
    );

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  const { jobId, kind } = parsed.data;

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, title, scheduled_at, amount, status, customers(name), workers(name), companies:company_id(name)"
    )
    .eq("id", jobId)
    .single();
  if (!job)
    return NextResponse.json(
      { error: "Trabajo no encontrado." },
      { status: 404 }
    );

  const { data: report } = await supabase
    .from("reports")
    .select("summary")
    .eq("job_id", jobId)
    .maybeSingle();

  type Rel = { name: string } | { name: string }[] | null;
  const relName = (rel: Rel) =>
    (Array.isArray(rel) ? rel[0]?.name : rel?.name) ?? null;

  const context = {
    tipo_de_mensaje: kind,
    empresa: relName(job.companies as Rel) ?? "la empresa",
    cliente: relName(job.customers as Rel) ?? "Cliente",
    tecnico: relName(job.workers as Rel),
    trabajo: job.title,
    fecha_agendada: job.scheduled_at ? formatDateTime(job.scheduled_at) : null,
    monto: job.amount ? formatCLP(job.amount) : null,
    resumen_del_trabajo_realizado: report?.summary ?? null,
  };

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 600,
      system: WHATSAPP_SYSTEM,
      messages: [
        { role: "user", content: JSON.stringify(context, null, 2) },
      ],
      output_config: { format: zodOutputFormat(aiMessageSchema) },
    });

    const out = response.parsed_output;
    if (!out)
      return NextResponse.json(
        { error: "La IA no pudo generar el mensaje." },
        { status: 502 }
      );

    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "whatsapp",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    return NextResponse.json({ mensaje: out.mensaje });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "whatsapp",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al generar el mensaje." },
      { status: 502 }
    );
  }
}
