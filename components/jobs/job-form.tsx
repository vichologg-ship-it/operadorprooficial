"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createJob } from "@/app/(dashboard)/jobs/actions";
import { PRIORITY_META } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";

type CustomerOption = { id: string; name: string; phone: string | null };
type Option = { id: string; name: string };
type ServiceOption = Option & { base_price: number };

const PRIORITY_ITEMS: Record<string, string> = Object.fromEntries(
  Object.entries(PRIORITY_META).map(([k, v]) => [k, v.label])
);

const NONE = "__none__";

function digits(s: string) {
  return s.replace(/\D/g, "");
}

export function JobForm({
  customers,
  services,
  workers,
  defaultCustomerId,
}: {
  customers: CustomerOption[];
  services: ServiceOption[];
  workers: Option[];
  defaultCustomerId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [customerId, setCustomerId] = useState(
    defaultCustomerId && customers.some((c) => c.id === defaultCustomerId)
      ? defaultCustomerId
      : ""
  );
  const [serviceId, setServiceId] = useState(NONE);
  const [workerId, setWorkerId] = useState(NONE);
  const [priority, setPriority] = useState("normal");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [comuna, setComuna] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [amount, setAmount] = useState("");

  const [intakeText, setIntakeText] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeMissing, setIntakeMissing] = useState<string[]>([]);
  const [intakeHint, setIntakeHint] = useState<string | null>(null);

  const customerItems: Record<string, string> = Object.fromEntries(
    customers.map((c) => [c.id, c.name])
  );
  const serviceItems: Record<string, string> = {
    [NONE]: "Sin servicio del catálogo",
    ...Object.fromEntries(services.map((s) => [s.id, s.name])),
  };
  const workerItems: Record<string, string> = {
    [NONE]: "Sin asignar",
    ...Object.fromEntries(workers.map((w) => [w.id, w.name])),
  };

  function handleServiceChange(value: string) {
    setServiceId(value);
    const service = services.find((s) => s.id === value);
    if (service) {
      if (!title.trim()) setTitle(service.name);
      if (!amount) setAmount(String(service.base_price));
    }
  }

  async function processIntake() {
    if (intakeText.trim().length < 10) {
      toast.error("Pega el mensaje del cliente primero.");
      return;
    }
    setIntakeLoading(true);
    setIntakeMissing([]);
    setIntakeHint(null);
    try {
      const res = await fetch("/api/ai/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: intakeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al procesar.");

      const intake = data.intake as {
        cliente_nombre: string;
        telefono: string;
        direccion: string;
        comuna: string;
        titulo: string;
        descripcion: string;
        urgencia: string;
        datos_faltantes: string[];
      };

      if (intake.titulo) setTitle(intake.titulo);
      if (intake.descripcion) setDescription(intake.descripcion);
      if (intake.direccion) setAddress(intake.direccion);
      if (intake.comuna) setComuna(intake.comuna);
      if (intake.urgencia && intake.urgencia in PRIORITY_ITEMS)
        setPriority(intake.urgencia);
      setIntakeMissing(intake.datos_faltantes ?? []);

      // ¿El cliente ya existe? Match por teléfono (últimos 8 dígitos) o nombre
      const phoneDigits = digits(intake.telefono).slice(-8);
      const nameLower = intake.cliente_nombre.trim().toLowerCase();
      const match = customers.find((c) => {
        if (phoneDigits.length >= 8 && c.phone) {
          if (digits(c.phone).slice(-8) === phoneDigits) return true;
        }
        return (
          nameLower.length > 3 && c.name.toLowerCase().includes(nameLower)
        );
      });

      if (match) {
        setCustomerId(match.id);
        setIntakeHint(`Cliente reconocido: ${match.name}.`);
      } else if (intake.cliente_nombre) {
        setIntakeHint(
          `"${intake.cliente_nombre}" no está en tus clientes. Créalo en Clientes y vuelve, o selecciona otro.`
        );
      }

      toast.success("Orden pre-llenada. Revisa antes de crear.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al procesar.");
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Selecciona un cliente.");
      return;
    }
    const input = {
      customer_id: customerId,
      title,
      description,
      service_id: serviceId === NONE ? "" : serviceId,
      worker_id: workerId === NONE ? "" : workerId,
      priority,
      address,
      comuna,
      scheduled_at: scheduledAt,
      amount: amount === "" ? "" : Number(amount),
    };

    startTransition(async () => {
      const res = await createJob(input);
      if (res.ok && res.id) {
        toast.success("Orden creada");
        router.push(`/jobs/${res.id}`);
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
            Crear desde WhatsApp
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={intakeText}
            onChange={(e) => setIntakeText(e.target.value)}
            rows={3}
            placeholder='Pega aquí el mensaje del cliente… Ej: "Hola, soy María de Los Aromos 234. Se me está goteando el calefont desde ayer, ¿pueden venir mañana en la mañana? Mi cel es +56 9 5551 0001"'
          />
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={processIntake}
              disabled={intakeLoading}
              className="bg-ai text-ai-foreground hover:bg-ai/85"
            >
              {intakeLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Pre-llenar orden con IA
            </Button>
          </div>
          {intakeHint && (
            <p className="text-xs text-muted-foreground">{intakeHint}</p>
          )}
          {intakeMissing.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-amber-400">
                <AlertTriangle className="size-4" />
                Conviene preguntar al cliente
              </p>
              <ul className="mt-1 list-inside list-disc text-muted-foreground">
                {intakeMissing.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos del trabajo</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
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
            {customers.length === 0 && (
              <p className="text-xs text-amber-400">
                Primero crea un cliente en la sección Clientes.
              </p>
            )}
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label>Servicio del catálogo</Label>
            <Select
              items={serviceItems}
              value={serviceId}
              onValueChange={(v) => handleServiceChange(v as string)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(serviceItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="title">Título *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Fuga de agua bajo el lavaplatos"
              required
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Detalle del problema, equipos, disponibilidad del cliente…"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Dirección</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Calle y número"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="comuna">Comuna</Label>
            <Input
              id="comuna"
              value={comuna}
              onChange={(e) => setComuna(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Planificación</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Trabajador</Label>
            <Select
              items={workerItems}
              value={workerId}
              onValueChange={(v) => setWorkerId(v as string)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(workerItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Prioridad</Label>
            <Select
              items={PRIORITY_ITEMS}
              value={priority}
              onValueChange={(v) => setPriority(v as string)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PRIORITY_ITEMS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="scheduled_at">Fecha agendada</Label>
            <Input
              id="scheduled_at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="amount">Monto acordado (CLP)</Label>
            <Input
              id="amount"
              type="number"
              min={0}
              step={1000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending || customers.length === 0}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          Crear orden
        </Button>
      </div>
    </form>
  );
}
