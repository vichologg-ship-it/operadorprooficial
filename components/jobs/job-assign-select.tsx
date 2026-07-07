"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { assignWorker } from "@/app/(dashboard)/jobs/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const NONE = "__none__";

export function JobAssignSelect({
  jobId,
  workerId,
  workers,
}: {
  jobId: string;
  workerId: string | null;
  workers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const items: Record<string, string> = {
    [NONE]: "Sin asignar",
    ...Object.fromEntries(workers.map((w) => [w.id, w.name])),
  };

  function handleChange(value: string) {
    const next = value === NONE ? null : value;
    if (next === workerId) return;
    startTransition(async () => {
      const res = await assignWorker(jobId, next);
      if (res.ok) {
        toast.success(next ? "Trabajo asignado" : "Asignación quitada");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        items={items}
        value={workerId ?? NONE}
        onValueChange={(v) => handleChange(v as string)}
      >
        <SelectTrigger className="w-full" disabled={pending}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {pending && (
        <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}
