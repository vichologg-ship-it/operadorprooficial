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
import { REVIEW_SYSTEM } from "@/lib/ai/prompts";
import { aiMessageSchema } from "@/lib/ai/schemas";

const bodySchema = z.object({ jobId: z.string().uuid() });

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`review:${profile.userId}`, 10, 60_000);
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
  const { jobId } = parsed.data;

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, title, customer_id, customers(name), companies:company_id(name)"
    )
    .eq("id", jobId)
    .single();
  if (!job)
    return NextResponse.json(
      { error: "Trabajo no encontrado." },
      { status: 404 }
    );

  const { data: settings } = await supabase
    .from("company_settings")
    .select("google_review_url")
    .eq("company_id", profile.companyId)
    .maybeSingle();

  if (!settings?.google_review_url)
    return NextResponse.json(
      {
        error:
          "Primero configura el link de reseñas de Google en Configuración.",
      },
      { status: 400 }
    );

  type Rel = { name: string } | { name: string }[] | null;
  const relName = (rel: Rel) =>
    (Array.isArray(rel) ? rel[0]?.name : rel?.name) ?? null;

  const context = {
    empresa: relName(job.companies as Rel) ?? "la empresa",
    cliente: relName(job.customers as Rel) ?? "Cliente",
    trabajo_realizado: job.title,
    link_de_resena: settings.google_review_url,
  };

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 500,
      system: REVIEW_SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(context, null, 2) }],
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
      feature: "review",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    const { data: created } = await supabase
      .from("review_requests")
      .insert({
        company_id: profile.companyId,
        job_id: jobId,
        customer_id: job.customer_id,
        channel: "whatsapp",
        message: out.mensaje,
        status: "pendiente",
      })
      .select("id")
      .single();

    return NextResponse.json({
      mensaje: out.mensaje,
      requestId: created?.id ?? null,
    });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "review",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al generar la solicitud de reseña." },
      { status: 502 }
    );
  }
}
