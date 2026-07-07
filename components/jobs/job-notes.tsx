"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addJobNote } from "@/app/(dashboard)/jobs/actions";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MessageSquare, Settings2 } from "lucide-react";

export type JobMessage = {
  id: string;
  type: "nota" | "sistema";
  body: string;
  created_at: string;
  profiles: { full_name: string } | null;
};

export function JobNotes({
  jobId,
  messages,
}: {
  jobId: string;
  messages: JobMessage[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = String(fd.get("body") ?? "").trim();
    if (!body) return;

    startTransition(async () => {
      const res = await addJobNote(jobId, { body });
      if (res.ok) {
        formRef.current?.reset();
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-2">
        <Textarea
          name="body"
          rows={2}
          placeholder="Escribe una nota interna… (el cliente no la ve)"
          maxLength={2000}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={pending}>
            {pending && <Loader2 className="size-3.5 animate-spin" />}
            Agregar nota
          </Button>
        </div>
      </form>

      {messages.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Sin actividad todavía.
        </p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) =>
            m.type === "sistema" ? (
              <li
                key={m.id}
                className="flex items-start gap-2.5 text-xs text-muted-foreground"
              >
                <Settings2 className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  {m.body}{" "}
                  <span className="opacity-70">
                    · {formatDateTime(m.created_at)}
                  </span>
                </span>
              </li>
            ) : (
              <li
                key={m.id}
                className="rounded-lg border border-border bg-secondary/40 p-3"
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MessageSquare className="size-3.5" />
                  <span className="font-medium text-foreground">
                    {m.profiles?.full_name ?? "Equipo"}
                  </span>
                  <span>· {formatDateTime(m.created_at)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm">{m.body}</p>
              </li>
            )
          )}
        </ul>
      )}
    </div>
  );
}
