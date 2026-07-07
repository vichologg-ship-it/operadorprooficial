import "server-only";

/**
 * Transcripción de audio con Whisper. La Claude API no acepta audio crudo,
 * así que el flujo es: audio → Whisper (texto) → Claude (estructura).
 * Soporta Groq (más barato/rápido) u OpenAI según qué API key exista.
 */
export async function transcribeAudio(
  blob: Blob,
  filename: string
): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  const useGroq = Boolean(groqKey && groqKey !== "placeholder");
  const apiKey = useGroq ? groqKey : openaiKey;

  if (!apiKey || apiKey === "placeholder") {
    throw new Error(
      "Falta configurar GROQ_API_KEY u OPENAI_API_KEY para transcribir audios."
    );
  }

  const url = useGroq
    ? "https://api.groq.com/openai/v1/audio/transcriptions"
    : "https://api.openai.com/v1/audio/transcriptions";
  const model = useGroq ? "whisper-large-v3-turbo" : "whisper-1";

  const form = new FormData();
  form.append("file", blob, filename);
  form.append("model", model);
  form.append("language", "es");
  form.append("response_format", "json");

  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Transcripción falló (${res.status}): ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text ?? "").trim();
}
