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
import { TONE_BASE } from "@/lib/ai/prompts";
import { JOB_STATUS_META, type JobStatus } from "@/types";

const bodySchema = z.object({ customerId: z.string().uuid() });

const aiSummarySchema = z.object({
  resumen: z.string(),
  patrones: z.array(z.string()),
  oportunidades: z.array(z.string()),
});

const SUMMARY_SYSTEM = `${TONE_BASE}

Recibirás el historial completo de un cliente: sus trabajos (con estado y monto), resúmenes de reportes técnicos y cotizaciones. Genera inteligencia comercial para el dueño de la empresa.

Reglas:
- resumen: 2-3 frases sobre la relación (antigüedad, frecuencia, cuánto ha facturado, qué tipo de trabajos pide).
- patrones: cosas que se repiten y que el dueño debería saber (mismo problema recurrente, siempre pide urgencias, paga lento si se nota en los datos). Máximo 3, lista vacía si no hay.
- oportunidades: acciones concretas de postventa que generen ingresos (mantención programada, cambio preventivo de un equipo viejo mencionado en reportes, cotización que quedó sin responder y vale la pena retomar). Máximo 3.
- Basado SOLO en los datos entregados. Sin inventos ni relleno.`;

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`summary:${profile.userId}`, 6, 60_000);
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
  const { customerId } = parsed.data;

  const supabase = await createClient();
  const [{ data: customer }, { data: jobs }, { data: quotes }] =
    await Promise.all([
      supabase
        .from("customers")
        .select("id, name, customer_type, created_at")
        .eq("id", customerId)
        .single(),
      supabase
        .from("jobs")
        .select("title, status, amount, created_at, reports(summary)")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("quotes")
        .select("status, total, created_at")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  if (!customer)
    return NextResponse.json(
      { error: "Cliente no encontrado." },
      { status: 404 }
    );
  if (!jobs || jobs.length === 0)
    return NextResponse.json(
      { error: "Este cliente aún no tiene trabajos para analizar." },
      { status: 400 }
    );

  const history = {
    cliente: customer.name,
    tipo: customer.customer_type,
    cliente_desde: customer.created_at,
    trabajos: jobs.map((j) => ({
      titulo: j.title,
      estado: JOB_STATUS_META[j.status as JobStatus]?.label ?? j.status,
      monto_clp: j.amount,
      fecha: j.created_at,
      reporte: Array.isArray(j.reports)
        ? (j.reports[0]?.summary ?? null)
        : ((j.reports as { summary: string } | null)?.summary ?? null),
    })),
    cotizaciones: (quotes ?? []).map((q) => ({
      estado: q.status,
      total_clp: q.total,
      fecha: q.created_at,
    })),
    fecha_actual: new Date().toISOString().slice(0, 10),
  };

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 1200,
      system: SUMMARY_SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(history, null, 2) }],
      output_config: { format: zodOutputFormat(aiSummarySchema) },
    });

    const out = response.parsed_output;
    if (!out)
      return NextResponse.json(
        { error: "La IA no pudo analizar el historial." },
        { status: 502 }
      );

    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "summary",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    // Persistir como texto legible en la ficha del cliente
    const text = [
      out.resumen,
      out.patrones.length
        ? `\nPatrones:\n${out.patrones.map((p) => `• ${p}`).join("\n")}`
        : "",
      out.oportunidades.length
        ? `\nOportunidades de postventa:\n${out.oportunidades.map((o) => `• ${o}`).join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    await supabase
      .from("customers")
      .update({ ai_summary: text })
      .eq("id", customerId);

    return NextResponse.json({ summary: text });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "summary",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al analizar el historial." },
      { status: 502 }
    );
  }
}
