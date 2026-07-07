"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleProfileActive } from "@/app/(dashboard)/settings/actions";
import { ROLE_LABELS, type Role } from "@/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Check, Copy, Loader2, UserPlus, Users } from "lucide-react";

export type TeamMember = {
  id: string;
  full_name: string;
  role: Role;
  is_active: boolean;
};

type UnlinkedWorker = { id: string; name: string };

const ROLE_ITEMS: Record<string, string> = {
  admin: "Administrador (oficina)",
  worker: "Técnico (panel móvil)",
};

const NONE = "__none__";

export function TeamPanel({
  members,
  unlinkedWorkers,
  currentUserId,
  isOwner,
}: {
  members: TeamMember[];
  unlinkedWorkers: UnlinkedWorker[];
  currentUserId: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("worker");
  const [linkWorker, setLinkWorker] = useState(NONE);
  const [inviting, setInviting] = useState(false);
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setInviting(true);
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(fd.get("email") ?? ""),
          fullName: String(fd.get("fullName") ?? ""),
          role,
          workerId: role === "worker" && linkWorker !== NONE ? linkWorker : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo invitar.");
      setCredentials({ email: data.email, password: data.password });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo invitar.");
    } finally {
      setInviting(false);
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    await navigator.clipboard.writeText(
      `Acceso a OperadorPro IA\nUsuario: ${credentials.email}\nContraseña temporal: ${credentials.password}\nEntra en: ${window.location.origin}/login`
    );
    setCopied(true);
    toast.success("Credenciales copiadas — envíalas por WhatsApp");
    setTimeout(() => setCopied(false), 2000);
  }

  function closeDialog(next: boolean) {
    setOpen(next);
    if (!next) {
      setCredentials(null);
      setLinkWorker(NONE);
    }
  }

  function toggleActive(member: TeamMember) {
    startTransition(async () => {
      const res = await toggleProfileActive(member.id, !member.is_active);
      if (res.ok) {
        toast.success(
          member.is_active ? "Acceso desactivado" : "Acceso reactivado"
        );
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-4 text-muted-foreground" />
          Equipo
        </CardTitle>
        {isOwner && (
          <Dialog open={open} onOpenChange={closeDialog}>
            <DialogTrigger
              render={
                <Button size="sm">
                  <UserPlus className="size-4" />
                  Invitar
                </Button>
              }
            />
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Invitar al equipo</DialogTitle>
              </DialogHeader>

              {credentials ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-ai/30 bg-ai/10 p-4 text-sm">
                    <p className="font-medium text-ai">Cuenta creada ✓</p>
                    <p className="mt-2">
                      Usuario:{" "}
                      <span className="font-mono">{credentials.email}</span>
                    </p>
                    <p>
                      Contraseña temporal:{" "}
                      <span className="font-mono font-semibold">
                        {credentials.password}
                      </span>
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Guárdala ahora: no se volverá a mostrar. Pídele que la
                      cambie al entrar.
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={copyCredentials}>
                      {copied ? (
                        <Check className="size-4 text-ai" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                      Copiar credenciales
                    </Button>
                    <Button size="sm" onClick={() => closeDialog(false)}>
                      Listo
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="inv-name">Nombre *</Label>
                    <Input id="inv-name" name="fullName" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-email">Correo *</Label>
                    <Input id="inv-email" name="email" type="email" required />
                  </div>
                  <div className="space-y-2">
                    <Label>Rol</Label>
                    <Select
                      items={ROLE_ITEMS}
                      value={role}
                      onValueChange={(v) => setRole(v as string)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(ROLE_ITEMS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {role === "worker" && unlinkedWorkers.length > 0 && (
                    <div className="space-y-2">
                      <Label>Vincular a trabajador existente</Label>
                      <Select
                        items={{
                          [NONE]: "Crear registro nuevo",
                          ...Object.fromEntries(
                            unlinkedWorkers.map((w) => [w.id, w.name])
                          ),
                        }}
                        value={linkWorker}
                        onValueChange={(v) => setLinkWorker(v as string)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>
                            Crear registro nuevo
                          </SelectItem>
                          {unlinkedWorkers.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Así sus trabajos asignados aparecen en su panel móvil.
                      </p>
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => closeDialog(false)}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={inviting}>
                      {inviting && <Loader2 className="size-4 animate-spin" />}
                      Crear acceso
                    </Button>
                  </div>
                </form>
              )}
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {members.map((m) => {
            const initials = m.full_name
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <li key={m.id} className="flex items-center gap-3">
                <Avatar className="size-8 border border-border">
                  <AvatarFallback className="bg-secondary text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-medium ${m.is_active ? "" : "text-muted-foreground line-through"}`}
                  >
                    {m.full_name}
                    {m.id === currentUserId && (
                      <span className="text-muted-foreground"> (tú)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ROLE_LABELS[m.role]}
                  </p>
                </div>
                {!m.is_active && (
                  <Badge
                    variant="outline"
                    className="border-zinc-500/30 text-zinc-400"
                  >
                    Inactivo
                  </Badge>
                )}
                {isOwner && m.id !== currentUserId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => toggleActive(m)}
                  >
                    {m.is_active ? "Desactivar" : "Reactivar"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
