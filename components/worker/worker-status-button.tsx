"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { workerUpdateStatus } from "@/app/(worker)/worker/actions";
import type { JobStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, Navigation, Play, Flag } from "lucide-react";

const NEXT_STEP: Partial<
  Record<
    JobStatus,
    {
      next: JobStatus;
      label: string;
      confirm?: string;
      className: string;
      icon: "nav" | "play" | "flag";
    }
  >
> = {
  asignado: {
    next: "en_camino",
    label: "Voy en camino",
    className: "bg-cyan-500 text-white hover:bg-cyan-500/85",
    icon: "nav",
  },
  en_camino: {
    next: "en_proceso",
    label: "Llegué, empezar trabajo",
    className: "bg-primary text-primary-foreground hover:bg-primary/85",
    icon: "play",
  },
  en_proceso: {
    next: "terminado",
    label: "Terminar trabajo",
    confirm:
      "¿Terminaste el trabajo? Idealmente ya subiste fotos del después y tu audio.",
    className: "bg-ai text-ai-foreground hover:bg-ai/85",
    icon: "flag",
  },
};

const ICONS = { nav: Navigation, play: Play, flag: Flag };

export function WorkerStatusButton({
  jobId,
  status,
}: {
  jobId: string;
  status: JobStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const step = NEXT_STEP[status];

  if (status === "terminado" || status === "cobrado") {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg border border-ai/30 bg-ai/10 p-4 text-sm font-medium text-ai">
        <CheckCircle2 className="size-5" />
        Trabajo terminado. ¡Buen trabajo!
      </div>
    );
  }

  if (!step) {
    return (
      <p className="rounded-lg border border-border p-4 text-center text-sm text-muted-foreground">
        Este trabajo lo está gestionando la oficina.
      </p>
    );
  }

  const Icon = ICONS[step.icon];

  function handleClick() {
    if (!step) return;
    if (step.confirm && !window.confirm(step.confirm)) return;
    startTransition(async () => {
      const res = await workerUpdateStatus(jobId, step.next);
      if (res.ok) {
        toast.success(step.label);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Button
      type="button"
      disabled={pending}
      onClick={handleClick}
      className={`h-14 w-full text-base font-semibold ${step.className}`}
    >
      {pending ? (
        <Loader2 className="size-5 animate-spin" />
      ) : (
        <Icon className="size-5" />
      )}
      {step.label}
    </Button>
  );
}
