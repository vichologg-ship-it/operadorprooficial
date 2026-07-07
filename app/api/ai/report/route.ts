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
import { transcribeAudio } from "@/lib/ai/transcribe";
import { REPORT_SYSTEM } from "@/lib/ai/prompts";
import { aiReportSchema } from "@/lib/ai/schemas";

const bodySchema = z.object({ jobId: z.string().uuid() });

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const rl = rateLimit(`report:${profile.userId}`, 5, 60_000);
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
      "id, title, description, address, comuna, scheduled_at, customers(name, address, comuna), workers(name), services(name), companies:company_id(name)"
    )
    .eq("id", jobId)
    .single();
  if (!job)
    return NextResponse.json(
      { error: "Trabajo no encontrado." },
      { status: 404 }
    );

  // Audios del trabajo: transcribir los que falten
  const { data: audios } = await supabase
    .from("job_audio_notes")
    .select("id, storage_path, transcription")
    .eq("job_id", jobId)
    .order("created_at");

  if (!audios || audios.length === 0)
    return NextResponse.json(
      { error: "Este trabajo no tiene audios. El técnico debe grabar uno desde su panel." },
      { status: 400 }
    );

  const transcripts: string[] = [];
  const t0 = Date.now();

  try {
    for (const audio of audios) {
      if (audio.transcription) {
        transcripts.push(audio.transcription);
        continue;
      }
      const { data: file, error: dlError } = await supabase.storage
        .from("job-audios")
        .download(audio.storage_path);
      if (dlError || !file) continue;

      const filename = audio.storage_path.split("/").pop() ?? "audio.webm";
      const text = await transcribeAudio(file, filename);
      if (!text) continue;

      await supabase
        .from("job_audio_notes")
        .update({ transcription: text, transcribed_at: new Date().toISOString() })
        .eq("id", audio.id);

      await logAiCall({
        companyId: profile.companyId,
        userId: profile.userId,
        feature: "transcribe",
        model: "whisper",
        latencyMs: Date.now() - t0,
      });
      transcripts.push(text);
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al transcribir." },
      { status: 502 }
    );
  }

  if (transcripts.length === 0)
    return NextResponse.json(
      { error: "No se pudo transcribir ningún audio." },
      { status: 502 }
    );

  // Contadores de fotos para dar contexto al reporte
  const { count: photoCount } = await supabase
    .from("job_photos")
    .select("id", { count: "exact", head: true })
    .eq("job_id", jobId);

  type Rel = { name: string } | { name: string }[] | null;
  const relName = (rel: Rel) =>
    (Array.isArray(rel) ? rel[0]?.name : rel?.name) ?? null;

  const context = {
    empresa: relName(job.companies as Rel) ?? "la empresa",
    cliente: relName(job.customers as Rel) ?? "Cliente",
    trabajo: job.title,
    descripcion_original: job.description ?? "(sin descripción)",
    servicio: relName(job.services as Rel),
    tecnico: relName(job.workers as Rel),
    direccion: job.address ?? null,
    fotos_disponibles: photoCount ?? 0,
  };

  const userPrompt = `DATOS DEL TRABAJO:\n${JSON.stringify(context, null, 2)}\n\nTRANSCRIPCIÓN DE AUDIOS DEL TÉCNICO:\n${transcripts
    .map((t, i) => `--- Audio ${i + 1} ---\n${t}`)
    .join("\n\n")}`;

  const started = Date.now();
  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      system: REPORT_SYSTEM,
      messages: [{ role: "user", content: userPrompt }],
      output_config: { format: zodOutputFormat(aiReportSchema) },
    });

    const report = response.parsed_output;
    if (!report)
      return NextResponse.json(
        { error: "La IA no pudo generar el reporte. Intenta de nuevo." },
        { status: 502 }
      );

    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "report",
      model: AI_MODEL,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - started,
    });

    // Upsert del reporte (uno por trabajo en el MVP)
    const { data: existing } = await supabase
      .from("reports")
      .select("id")
      .eq("job_id", jobId)
      .maybeSingle();

    const row = {
      status: "generado",
      summary: report.resumen_tecnico,
      actions: report.acciones,
      materials_used: report.materiales,
      issues: report.problemas,
      recommendations: report.recomendaciones,
      final_text: report.texto_reporte_final,
    };

    let reportId = existing?.id as string | undefined;
    if (existing) {
      await supabase.from("reports").update(row).eq("id", existing.id);
    } else {
      const { data: created, error } = await supabase
        .from("reports")
        .insert({
          company_id: profile.companyId,
          job_id: jobId,
          created_by: profile.userId,
          ...row,
        })
        .select("id")
        .single();
      if (error)
        return NextResponse.json(
          { error: "No se pudo guardar el reporte." },
          { status: 500 }
        );
      reportId = created.id;
    }

    return NextResponse.json({
      reportId,
      report,
      datosFaltantes: report.datos_faltantes,
    });
  } catch (err) {
    await logAiCall({
      companyId: profile.companyId,
      userId: profile.userId,
      feature: "report",
      model: AI_MODEL,
      status: "error",
      error: err instanceof Error ? err.message : "unknown",
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(
      { error: "Error al generar el reporte con IA." },
      { status: 502 }
    );
  }
}
