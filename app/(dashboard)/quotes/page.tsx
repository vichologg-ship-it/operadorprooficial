import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { QUOTE_STATUS_META, type QuoteStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Cotizaciones" };

const STATUSES = Object.keys(QUOTE_STATUS_META) as QuoteStatus[];

type QuoteRow = {
  id: string;
  quote_number: number;
  status: QuoteStatus;
  total: number;
  valid_until: string | null;
  created_at: string;
  customers: { name: string } | null;
};

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireManager();
  const { status } = await searchParams;
  const activeFilter = STATUSES.includes(status as QuoteStatus)
    ? (status as QuoteStatus)
    : null;

  const supabase = await createClient();
  let query = supabase
    .from("quotes")
    .select("id, quote_number, status, total, valid_until, created_at, customers(name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (activeFilter) query = query.eq("status", activeFilter);

  const { data } = await query;
  const quotes = (data ?? []) as unknown as QuoteRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Cotizaciones
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {quotes.length} cotización{quotes.length !== 1 ? "es" : ""}
            {activeFilter
              ? ` en "${QUOTE_STATUS_META[activeFilter].label}"`
              : ""}
          </p>
        </div>
        <Button render={<Link href="/quotes/new" />}>
          <Plus className="size-4" />
          Nueva cotización
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link
          href="/quotes"
          className={cn(
            "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            !activeFilter
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-border text-muted-foreground hover:text-foreground"
          )}
        >
          Todas
        </Link>
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/quotes?status=${s}`}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeFilter === s
                ? QUOTE_STATUS_META[s].className
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {QUOTE_STATUS_META[s].label}
          </Link>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {quotes.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <FileText className="size-9 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {activeFilter
                  ? "No hay cotizaciones en este estado."
                  : "Aún no hay cotizaciones. Crea la primera."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="hidden md:table-cell">Creada</TableHead>
                  <TableHead className="hidden md:table-cell">Vence</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotes.map((q) => {
                  const meta = QUOTE_STATUS_META[q.status];
                  return (
                    <TableRow key={q.id}>
                      <TableCell className="tabular text-xs text-muted-foreground">
                        <Link href={`/quotes/${q.id}`} className="block">
                          {String(q.quote_number ?? 0).padStart(4, "0")}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/quotes/${q.id}`}
                          className="block font-medium hover:text-primary"
                        >
                          {q.customers?.name ?? "Cliente"}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {formatDate(q.created_at)}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {formatDate(q.valid_until)}
                      </TableCell>
                      <TableCell className="tabular text-right font-medium">
                        {formatCLP(q.total)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={meta.className}>
                          {meta.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
