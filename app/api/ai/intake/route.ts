import { NextResponse } from "next/server";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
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
  text: z.string().trim().min(10).max(4000),
});

const aiIntakeSchema = z.object({
  cliente_nombre: z.string(),
  telefono: z.string(),
  direccion: z.string(),
  comuna: z.string(),
  titulo: z.string(),
  descripcion: z.string(),
  urgencia: z.enum(["baja", "normal", "alta", "urgente"]),
  datos_faltantes: z.array(z.string()),
});

const INTAKE_SYSTEM = `${TONE_BASE}

Recibirás el texto pegado de una conversación o mensaje de WhatsApp donde un cliente pide un servicio técnico. Extrae los datos para crear la orden de trabajo.

Reglas:
- cliente_nombre / telefono / direccion / comuna: SOLO si aparecen en el texto. Si no están, deja el campo como string vacío "".
- titulo: corto y accionable, como lo escribiría un técnico (ej: "Fuga de agua bajo lavaplatos"). Nunca vacío.
- descripcion: resume el problema con todos los datos técnicos mencionados (equipos, síntomas, horarios de disponibilidad del cliente).
- urgencia: infierela del texto. Fuga activa, sin luz total, olor a gas = "urgente". "Cuando puedan" = "baja". Por defecto "normal".
- datos_faltantes: lo que faltaría para agendar bien (dirección exacta, disponibilidad, fotos, modelo del equipo). Máximo 4.`;

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`intake:${profile.userId}`, 10, 60_000);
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
      { error: "Pega el mensaje del cliente (mínimo 10 caracteres)." },
      { status: 400 }
    );

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 1200,
      system: INTAKE_SYSTEM,
      messages: [{ role: "user", content: parsed.data.text }],
      output_config: { format: zodOutputFormat(aiIntakeSchema) },
    });

    const intake = response.parsed_output;
    if (!intake)
      return NextResponse.json(
        { error: "La IA no pudo leer el mensaje." },
        { status: 502 }
      );

    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "intake",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    return NextResponse.json({ intake });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "intake",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al procesar el mensaje." },
      { status: 502 }
    );
  }
}
