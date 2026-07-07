"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { changeQuoteStatus } from "@/app/(dashboard)/quotes/actions";
import { QUOTE_STATUS_META, type QuoteStatus } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const ITEMS: Record<string, string> = Object.fromEntries(
  Object.entries(QUOTE_STATUS_META).map(([k, v]) => [k, v.label])
);

export function QuoteStatusSelect({
  quoteId,
  status,
}: {
  quoteId: string;
  status: QuoteStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(value: string) {
    if (value === status) return;
    startTransition(async () => {
      const res = await changeQuoteStatus(quoteId, value);
      if (res.ok) {
        toast.success(
          `Cotización marcada como ${QUOTE_STATUS_META[value as QuoteStatus].label.toLowerCase()}`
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
        items={ITEMS}
        value={status}
        onValueChange={(v) => handleChange(v as string)}
      >
        <SelectTrigger className="w-full" disabled={pending}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(ITEMS).map(([value, label]) => (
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
