"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createQuote } from "@/app/(dashboard)/quotes/actions";
import { formatCLP } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Sparkles, Trash2 } from "lucide-react";

type Option = { id: string; name: string };
type CatalogItem = { id: string; name: string; price: number };

type QuoteItem = {
  description: string;
  quantity: number;
  unit_price: number;
};

const NONE = "__none__";

export function QuoteBuilder({
  customers,
  services,
  materials,
  taxRate,
  defaultCustomerId,
  jobId,
  jobTitle,
}: {
  customers: Option[];
  services: CatalogItem[];
  materials: CatalogItem[];
  taxRate: number;
  defaultCustomerId?: string;
  jobId?: string;
  jobTitle?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [customerId, setCustomerId] = useState(
    defaultCustomerId && customers.some((c) => c.id === defaultCustomerId)
      ? defaultCustomerId
      : ""
  );
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [notes, setNotes] = useState("");
  const [validDays, setValidDays] = useState("15");
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);

  const customerItems: Record<string, string> = Object.fromEntries(
    customers.map((c) => [c.id, c.name])
  );

  const catalogItems: Record<string, string> = useMemo(
    () => ({
      [NONE]: "Agregar del catálogo…",
      ...Object.fromEntries(
        services.map((s) => [`s:${s.id}`, `🔧 ${s.name}`])
      ),
      ...Object.fromEntries(
        materials.map((m) => [`m:${m.id}`, `📦 ${m.name}`])
      ),
    }),
    [services, materials]
  );

  const subtotal = Math.round(
    items.reduce((sum, it) => sum + it.quantity * it.unit_price, 0)
  );
  const tax = Math.round((subtotal * taxRate) / 100);
  const total = subtotal + tax;

  function updateItem(index: number, patch: Partial<QuoteItem>) {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, ...patch } : it))
    );
  }

  function addFromCatalog(key: string) {
    if (key === NONE) return;
    const [kind, id] = [key[0], key.slice(2)];
    const source = kind === "s" ? services : materials;
    const found = source.find((x) => x.id === id);
    if (!found) return;
    setItems((prev) => [
      ...prev,
      { description: found.name, quantity: 1, unit_price: found.price },
    ]);
  }

  async function generateWithAi() {
    if (aiText.trim().length < 10) {
      toast.error("Describe el trabajo con un poco más de detalle.");
      return;
    }
    setAiLoading(true);
    setQuestions([]);
    try {
      const res = await fetch("/api/ai/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al generar.");

      const draft = data.draft as {
        items: {
          descripcion: string;
          cantidad: number;
          precio_neto_sugerido: number;
        }[];
        notas: string;
        preguntas_para_cliente: string[];
      };

      setItems(
        draft.items.map((it) => ({
          description: it.descripcion,
          quantity: it.cantidad || 1,
          unit_price: Math.round(it.precio_neto_sugerido || 0),
        }))
      );
      if (draft.notas) setNotes(draft.notas);
      setQuestions(draft.preguntas_para_cliente ?? []);
      toast.success("Borrador generado. Revisa precios antes de enviar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al generar.");
    } finally {
      setAiLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Selecciona un cliente.");
      return;
    }
    startTransition(async () => {
      const res = await createQuote({
        customer_id: customerId,
        job_id: jobId ?? "",
        notes,
        valid_days: Number(validDays) || 15,
        items,
      });
      if (res.ok && res.id) {
        toast.success("Cotización creada");
        router.push(`/quotes/${res.id}`);
        router.refresh();
      } else if (!res.ok) {
        toast.error(res.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="border-ai/25">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-ai" />
            Asistente IA
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            rows={3}
            placeholder="Pega el mensaje del cliente o describe el trabajo… Ej: instalar 2 splits de 12000 BTU en casa de 2 pisos, uno en living y otro en dormitorio, cañería de unos 4 metros cada uno."
          />
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={generateWithAi}
              disabled={aiLoading}
              className="bg-ai text-ai-foreground hover:bg-ai/85"
            >
              {aiLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Generar ítems con IA
            </Button>
          </div>
          {questions.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <p className="font-medium text-amber-400">
                Antes de enviar, conviene preguntar al cliente:
              </p>
              <ul className="mt-1 list-inside list-disc text-muted-foreground">
                {questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Cliente *</Label>
            <Select
              items={customerItems}
              value={customerId || null}
              onValueChange={(v) => setCustomerId((v as string) ?? "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecciona un cliente" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="valid-days">Validez (días)</Label>
            <Input
              id="valid-days"
              type="number"
              min={1}
              max={120}
              value={validDays}
              onChange={(e) => setValidDays(e.target.value)}
            />
          </div>
          {jobId && (
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Vinculada a la orden: {jobTitle ?? jobId}. Al aceptarse, la orden
              pasará a &quot;Aceptado&quot; con el monto de esta cotización.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Ítems (precios netos)</CardTitle>
          <div className="flex items-center gap-2">
            <Select items={catalogItems} value={NONE} onValueChange={(v) => addFromCatalog(v as string)}>
              <SelectTrigger className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(catalogItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  { description: "", quantity: 1, unit_price: 0 },
                ])
              }
            >
              <Plus className="size-4" />
              Ítem
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Agrega ítems del catálogo, crea uno vacío o usa el asistente IA.
            </p>
          ) : (
            items.map((it, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_70px_110px_90px_32px] items-center gap-2"
              >
                <Input
                  value={it.description}
                  onChange={(e) =>
                    updateItem(i, { description: e.target.value })
                  }
                  placeholder="Descripción"
                />
                <Input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={it.quantity}
                  onChange={(e) =>
                    updateItem(i, { quantity: Number(e.target.value) })
                  }
                  aria-label="Cantidad"
                />
                <Input
                  type="number"
                  min={0}
                  step={1000}
                  value={it.unit_price}
                  onChange={(e) =>
                    updateItem(i, { unit_price: Number(e.target.value) })
                  }
                  aria-label="Precio unitario neto"
                />
                <p className="tabular text-right text-sm">
                  {formatCLP(Math.round(it.quantity * it.unit_price))}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Quitar ítem"
                  onClick={() =>
                    setItems((prev) => prev.filter((_, x) => x !== i))
                  }
                >
                  <Trash2 className="size-3.5 text-muted-foreground" />
                </Button>
              </div>
            ))
          )}

          {items.length > 0 && (
            <>
              <Separator />
              <div className="ml-auto w-56 space-y-1 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Neto</span>
                  <span className="tabular">{formatCLP(subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>IVA ({taxRate}%)</span>
                  <span className="tabular">{formatCLP(tax)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold">
                  <span>Total</span>
                  <span className="tabular">{formatCLP(total)}</span>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notas de la cotización</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Supuestos, exclusiones, condiciones…"
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending || items.length === 0}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          Crear cotización
        </Button>
      </div>
    </form>
  );
}
