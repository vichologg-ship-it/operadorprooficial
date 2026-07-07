import type { Metadata } from "next";
import { HardHat, Pencil, Phone, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  WorkerFormDialog,
  type WorkerFormData,
} from "@/components/workers/worker-form-dialog";

export const metadata: Metadata = { title: "Trabajadores" };

const SPECIALTY_LABELS: Record<string, string> = {
  gasfiteria: "Gasfitería",
  electricidad: "Electricidad",
  climatizacion: "Climatización",
  construccion: "Construcción",
  mantencion: "Mantención general",
  otro: "Otro",
};

type WorkerRow = WorkerFormData & {
  jobs: { count: number }[];
};

export default async function WorkersPage() {
  await requireManager();
  const supabase = await createClient();

  const { data } = await supabase
    .from("workers")
    .select("id, name, phone, specialty, is_active, jobs(count)")
    .order("is_active", { ascending: false })
    .order("name");

  const workers = (data ?? []) as unknown as WorkerRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Trabajadores
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tu equipo en terreno.
          </p>
        </div>
        <WorkerFormDialog
          trigger={
            <Button>
              <Plus className="size-4" />
              Nuevo trabajador
            </Button>
          }
        />
      </div>

      {workers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <HardHat className="size-9 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Registra a tu primer maestro para poder asignarle trabajos.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {workers.map((w) => {
            const initials = w.name
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <Card key={w.id} className={w.is_active ? "" : "opacity-60"}>
                <CardContent className="flex items-start gap-4 pt-6">
                  <Avatar className="size-11 border border-border">
                    <AvatarFallback className="bg-secondary text-sm font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-medium">{w.name}</p>
                      <WorkerFormDialog
                        worker={w}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar a ${w.name}`}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="font-normal">
                        {SPECIALTY_LABELS[w.specialty ?? "otro"] ??
                          w.specialty}
                      </Badge>
                      {!w.is_active && (
                        <Badge
                          variant="outline"
                          className="border-zinc-500/30 text-zinc-400"
                        >
                          Inactivo
                        </Badge>
                      )}
                    </div>
                    {w.phone && (
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Phone className="size-3.5" />
                        {w.phone}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {w.jobs?.[0]?.count ?? 0} trabajo
                      {(w.jobs?.[0]?.count ?? 0) !== 1 ? "s" : ""} en total
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
