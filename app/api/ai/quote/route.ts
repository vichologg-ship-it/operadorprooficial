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

const bodySchema = z.object({
  description: z.string().trim().min(10).max(4000),
});

const aiQuoteSchema = z.object({
  items: z.array(
    z.object({
      descripcion: z.string(),
      cantidad: z.number(),
      precio_neto_sugerido: z.number(),
      origen: z.string(),
    })
  ),
  notas: z.string(),
  preguntas_para_cliente: z.array(z.string()),
});

const QUOTE_SYSTEM = `${TONE_BASE}

Recibirás la descripción libre de un trabajo a cotizar y el catálogo de servicios y materiales de la empresa con sus precios NETOS en CLP.

Genera un borrador de cotización. Reglas:
- items: descompón el trabajo en ítems cotizables. Si un ítem calza con el catálogo, usa SU nombre y SU precio y marca origen "catalogo". Si no está en el catálogo, estima un precio de mercado chileno razonable y marca origen "estimado".
- cantidad: número (puede ser decimal para metros/horas).
- precio_neto_sugerido: entero en CLP, SIN IVA.
- notas: 1-2 frases con supuestos de la cotización (ej: "No incluye reparación de tabiquería").
- preguntas_para_cliente: dudas que cambiarían el precio y conviene resolver antes de enviar (máximo 4). Lista vacía si no hay.
- No inventes trabajos que el cliente no pidió.`;

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`quote:${profile.userId}`, 8, 60_000);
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
    return NextResponse.json(
      { error: "Describe el trabajo con al menos 10 caracteres." },
      { status: 400 }
    );

  const supabase = await createClient();
  const [{ data: services }, { data: materials }] = await Promise.all([
    supabase
      .from("services")
      .select("name, base_price, unit")
      .eq("is_active", true)
      .limit(100),
    supabase
      .from("materials")
      .select("name, price, unit")
      .eq("is_active", true)
      .limit(150),
  ]);

  const catalog = {
    servicios: (services ?? []).map((s) => ({
      nombre: s.name,
      precio_neto: s.base_price,
      unidad: s.unit,
    })),
    materiales: (materials ?? []).map((m) => ({
      nombre: m.name,
      precio_neto: m.price,
      unidad: m.unit,
    })),
  };

  const userPrompt = `CATÁLOGO DE LA EMPRESA:\n${JSON.stringify(catalog, null, 2)}\n\nTRABAJO A COTIZAR (descripción libre):\n${parsed.data.description}`;

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 2500,
      system: QUOTE_SYSTEM,
      messages: [{ role: "user", content: userPrompt }],
      output_config: { format: zodOutputFormat(aiQuoteSchema) },
    });

    const draft = response.parsed_output;
    if (!draft)
      return NextResponse.json(
        { error: "La IA no pudo generar el borrador." },
        { status: 502 }
      );

    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "quote",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    return NextResponse.json({ draft });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "quote",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al generar el borrador con IA." },
      { status: 502 }
    );
  }
}
