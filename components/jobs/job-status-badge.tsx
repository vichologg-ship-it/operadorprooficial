import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { JOB_STATUS_META, type JobStatus } from "@/types";

export function JobStatusBadge({
  status,
  className,
}: {
  status: JobStatus;
  className?: string;
}) {
  const meta = JOB_STATUS_META[status] ?? JOB_STATUS_META.nuevo;
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", meta.className, className)}
    >
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </Badge>
  );
}
