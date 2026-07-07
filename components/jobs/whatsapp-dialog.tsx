"use client";

import { useState } from "react";
import { toast } from "sonner";
import { waLink } from "@/lib/whatsapp";
import {
  WHATSAPP_KIND_LABELS,
  type WhatsAppKind,
} from "@/lib/ai/schemas";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Sparkles,
} from "lucide-react";

export function WhatsAppDialog({
  jobId,
  phone,
  trigger,
}: {
  jobId: string;
  phone: string | null;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [loadingKind, setLoadingKind] = useState<WhatsAppKind | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  async function generate(kind: WhatsAppKind) {
    setLoadingKind(kind);
    try {
      const res = await fetch("/api/ai/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, kind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al generar.");
      setMessage(data.mensaje);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al generar.");
    } finally {
      setLoadingKind(null);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    toast.success("Mensaje copiado");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-ai" />
            Mensaje para WhatsApp
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          {(
            Object.entries(WHATSAPP_KIND_LABELS) as [WhatsAppKind, string][]
          ).map(([kind, label]) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              disabled={loadingKind !== null}
              onClick={() => generate(kind)}
            >
              {loadingKind === kind ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5 text-ai" />
              )}
              {label}
            </Button>
          ))}
        </div>

        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={6}
          placeholder="Elige un tipo de mensaje y la IA lo redacta. Puedes editarlo antes de enviar."
          className="text-sm"
        />

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={copy}
            disabled={!message}
          >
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
              disabled={!message}
              className="bg-ai text-ai-foreground hover:bg-ai/85"
              render={
                <a
                  href={message ? waLink(phone, message) : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <MessageCircle className="size-4" />
              Abrir WhatsApp
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
