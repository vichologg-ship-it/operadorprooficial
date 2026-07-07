"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";

export function CustomerAiSummary({
  customerId,
  summary,
  hasJobs,
}: {
  customerId: string;
  summary: string | null;
  hasJobs: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [local, setLocal] = useState(summary);

  async function generate() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/customer-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al generar.");
      setLocal(data.summary);
      toast.success("Historial analizado");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al generar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-ai/25">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="size-4 text-ai" />
          Historial inteligente
        </CardTitle>
        {local && (
          <Button
            variant="ghost"
            size="sm"
            onClick={generate}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            Actualizar
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {local ? (
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">
            {local}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              {hasJobs
                ? "La IA analiza todos los trabajos, reportes y cotizaciones de este cliente y te dice qué patrones hay y dónde está la próxima venta."
                : "Cuando este cliente tenga trabajos, la IA podrá analizar su historial."}
            </p>
            <Button
              onClick={generate}
              disabled={loading || !hasJobs}
              size="sm"
              className="bg-ai text-ai-foreground hover:bg-ai/85"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Analizar historial
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
