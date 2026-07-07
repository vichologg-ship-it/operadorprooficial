"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createWorker, updateWorker } from "@/app/(dashboard)/workers/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const SPECIALTY_ITEMS: Record<string, string> = {
  gasfiteria: "Gasfitería",
  electricidad: "Electricidad",
  climatizacion: "Climatización",
  construccion: "Construcción",
  mantencion: "Mantención general",
  otro: "Otro",
};

const STATUS_ITEMS: Record<string, string> = {
  activo: "Activo",
  inactivo: "Inactivo",
};

export type WorkerFormData = {
  id: string;
  name: string;
  phone: string | null;
  specialty: string | null;
  is_active: boolean;
};

export function WorkerFormDialog({
  worker,
  trigger,
}: {
  worker?: WorkerFormData;
  trigger: React.ReactElement;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [specialty, setSpecialty] = useState(worker?.specialty ?? "otro");
  const [status, setStatus] = useState(
    worker ? (worker.is_active ? "activo" : "inactivo") : "activo"
  );
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      name: String(fd.get("name") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      specialty,
      is_active: status === "activo",
    };

    startTransition(async () => {
      const res = worker
        ? await updateWorker(worker.id, input)
        : await createWorker(input);
      if (res.ok) {
        toast.success(worker ? "Trabajador actualizado" : "Trabajador creado");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {worker ? "Editar trabajador" : "Nuevo trabajador"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="w-name">Nombre *</Label>
            <Input
              id="w-name"
              name="name"
              defaultValue={worker?.name ?? ""}
              placeholder="Nombre del maestro"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="w-phone">Teléfono</Label>
            <Input
              id="w-phone"
              name="phone"
              defaultValue={worker?.phone ?? ""}
              placeholder="+56 9 ..."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Especialidad</Label>
              <Select
                items={SPECIALTY_ITEMS}
                value={specialty}
                onValueChange={(v) => setSpecialty(v as string)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SPECIALTY_ITEMS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Estado</Label>
              <Select
                items={STATUS_ITEMS}
                value={status}
                onValueChange={(v) => setStatus(v as string)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_ITEMS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            El acceso a la app para el trabajador se configura después, en
            Configuración → Equipo. Aquí solo lo registras para asignarle
            trabajos.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {worker ? "Guardar cambios" : "Crear trabajador"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
