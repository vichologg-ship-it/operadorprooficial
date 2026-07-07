"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { registerJobAudio } from "@/app/(worker)/worker/actions";
import { Button } from "@/components/ui/button";
import { Loader2, Mic, Square, Trash2, Upload } from "lucide-react";

type Phase = "idle" | "recording" | "preview" | "uploading";

function pickMimeType(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const c of candidates) {
    if (
      typeof MediaRecorder !== "undefined" &&
      MediaRecorder.isTypeSupported(c)
    )
      return c;
  }
  return "";
}

export function AudioUpload({
  jobId,
  companyId,
}: {
  jobId: string;
  companyId: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        const b = new Blob(chunksRef.current, { type });
        setBlob(b);
        setPreviewUrl(URL.createObjectURL(b));
        setPhase("preview");
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setPhase("recording");
      timerRef.current = setInterval(
        () => setSeconds((s) => s + 1),
        1000
      );
    } catch {
      toast.error(
        "No se pudo acceder al micrófono. Revisa los permisos del navegador."
      );
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    recorderRef.current?.stop();
  }

  function discard() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setBlob(null);
    setPreviewUrl(null);
    setSeconds(0);
    setPhase("idle");
  }

  async function upload(b: Blob, durationSecs: number | null) {
    setPhase("uploading");
    try {
      const ext = b.type.includes("mp4") ? "m4a" : "webm";
      const path = `${companyId}/${jobId}/${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();

      const { error } = await supabase.storage
        .from("job-audios")
        .upload(path, b, { contentType: b.type || "audio/webm" });
      if (error) throw error;

      const res = await registerJobAudio(jobId, {
        storagePath: path,
        durationSecs,
      });
      if (!res.ok) throw new Error(res.error);

      toast.success("Audio subido. La oficina ya puede generar el reporte.");
      discard();
      router.refresh();
    } catch {
      toast.error("No se pudo subir el audio. Revisa tu conexión.");
      setPhase(blob ? "preview" : "idle");
    }
  }

  async function handleFilePicked(file: File | undefined) {
    if (!file) return;
    // Duración: se intenta leer del archivo; si no se puede, va null.
    const duration = await new Promise<number | null>((resolve) => {
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      audio.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(
          Number.isFinite(audio.duration) ? Math.round(audio.duration) : null
        );
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
    });
    await upload(file, duration);
  }

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-3">
      {phase === "idle" && (
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            className="h-14 flex-col gap-1 bg-ai text-ai-foreground hover:bg-ai/85"
            onClick={startRecording}
          >
            <Mic className="size-5" />
            <span className="text-xs font-semibold">GRABAR AUDIO</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-14 flex-col gap-1"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="size-5" />
            <span className="text-xs font-semibold">SUBIR ARCHIVO</span>
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              handleFilePicked(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {phase === "recording" && (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3">
          <span className="relative flex size-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-red-500" />
          </span>
          <p className="tabular flex-1 font-medium text-red-300">
            Grabando… {mmss}
          </p>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={stopRecording}
          >
            <Square className="size-3.5" />
            Detener
          </Button>
        </div>
      )}

      {phase === "preview" && previewUrl && blob && (
        <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
          <audio controls src={previewUrl} className="w-full" />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="flex-1"
              onClick={discard}
            >
              <Trash2 className="size-4" />
              Descartar
            </Button>
            <Button
              type="button"
              size="sm"
              className="flex-1 bg-ai text-ai-foreground hover:bg-ai/85"
              onClick={() => upload(blob, seconds || null)}
            >
              <Upload className="size-4" />
              Subir audio
            </Button>
          </div>
        </div>
      )}

      {phase === "uploading" && (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-border p-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Subiendo audio…
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Cuenta qué hiciste, qué materiales usaste y qué encontraste. La IA lo
        convierte en el reporte para el cliente.
      </p>
    </div>
  );
}
