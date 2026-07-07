"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { changeJobStatus } from "@/app/(dashboard)/jobs/actions";
import { JOB_STATUSES, JOB_STATUS_META, type JobStatus } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

const STATUS_ITEMS: Record<string, string> = Object.fromEntries(
  JOB_STATUSES.map((s) => [s, JOB_STATUS_META[s].label])
);

export function JobStatusSelect({
  jobId,
  status,
}: {
  jobId: string;
  status: JobStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(value: string) {
    if (value === status) return;
    startTransition(async () => {
      const res = await changeJobStatus(jobId, value);
      if (res.ok) {
        toast.success(
          `Estado cambiado a ${JOB_STATUS_META[value as JobStatus].label}`
        );
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        items={STATUS_ITEMS}
        value={status}
        onValueChange={(v) => handleChange(v as string)}
      >
        <SelectTrigger className="w-full" disabled={pending}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {JOB_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    JOB_STATUS_META[s].dot
                  )}
                />
                {JOB_STATUS_META[s].label}
              </span>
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
