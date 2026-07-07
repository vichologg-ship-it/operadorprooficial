"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { registerJobPhoto } from "@/app/(worker)/worker/actions";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "lucide-react";

type Kind = "antes" | "despues";

export function PhotoUpload({
  jobId,
  companyId,
}: {
  jobId: string;
  companyId: string;
}) {
  const router = useRouter();
  const antesRef = useRef<HTMLInputElement>(null);
  const despuesRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<Kind | null>(null);

  async function handleFile(file: File | undefined, kind: Kind) {
    if (!file) return;
    setUploading(kind);
    try {
      const blob = await compressImage(file);
      const path = `${companyId}/${jobId}/${crypto.randomUUID()}.jpg`;
      const supabase = createClient();

      const { error } = await supabase.storage
        .from("job-photos")
        .upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;

      const res = await registerJobPhoto(jobId, {
        storagePath: path,
        kind,
      });
      if (!res.ok) throw new Error(res.error);

      toast.success(
        kind === "antes" ? "Foto ANTES subida" : "Foto DESPUÉS subida"
      );
      router.refresh();
    } catch {
      toast.error("No se pudo subir la foto. Revisa tu conexión.");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <input
        ref={antesRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0], "antes");
          e.target.value = "";
        }}
      />
      <input
        ref={despuesRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0], "despues");
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="h-14 flex-col gap-1 border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
        disabled={uploading !== null}
        onClick={() => antesRef.current?.click()}
      >
        {uploading === "antes" ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <Camera className="size-5" />
        )}
        <span className="text-xs font-semibold">FOTO ANTES</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-14 flex-col gap-1 border-ai/30 text-ai hover:bg-ai/10 hover:text-emerald-300"
        disabled={uploading !== null}
        onClick={() => despuesRef.current?.click()}
      >
        {uploading === "despues" ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <Camera className="size-5" />
        )}
        <span className="text-xs font-semibold">FOTO DESPUÉS</span>
      </Button>
    </div>
  );
}
