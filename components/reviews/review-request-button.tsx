"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { markReviewSent } from "@/app/(dashboard)/reports/actions";
import { waLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Check, Copy, Loader2, MessageCircle, Star } from "lucide-react";

export function ReviewRequestButton({
  jobId,
  phone,
  alreadySent,
}: {
  jobId: string;
  phone: string | null;
  alreadySent: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();

  async function generate() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al generar.");
      setMessage(data.mensaje);
      setRequestId(data.requestId);
      setOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al generar.");
    } finally {
      setLoading(false);
    }
  }

  function markSent() {
    if (!requestId) return;
    startTransition(async () => {
      await markReviewSent(requestId);
      router.refresh();
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    toast.success("Mensaje copiado");
    markSent();
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <Button
        onClick={generate}
        disabled={loading}
        variant="outline"
        className="w-full border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Star className="size-4" />
        )}
        {alreadySent ? "Pedir reseña de nuevo" : "Pedir reseña en Google"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="size-4 text-amber-400" />
              Solicitud de reseña
            </DialogTitle>
          </DialogHeader>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={6}
            className="text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={copy}>
              {copied ? (
                <Check className="size-4 text-ai" />
              ) : (
                <Copy className="size-4" />
              )}
              Copiar
            </Button>
            {phone && (
              <Button
                size="sm"
                className="bg-ai text-ai-foreground hover:bg-ai/85"
                onClick={markSent}
                render={
                  <a
                    href={waLink(phone, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <MessageCircle className="size-4" />
                Enviar por WhatsApp
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
