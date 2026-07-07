import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Download,
  MessageCircle,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { QUOTE_STATUS_META, type QuoteStatus } from "@/types";
import { QuoteStatusSelect } from "@/components/quotes/quote-status-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Cotización" };

type QuoteDetail = {
  id: string;
  quote_number: number;
  status: QuoteStatus;
  subtotal: number;
  tax: number;
  total: number;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
  customers: { id: string; name: string; phone: string | null } | null;
  jobs: { id: string; job_number: number; title: string } | null;
  companies: { name: string } | null;
};

export default async function QuoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireManager();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: quoteData }, { data: itemsData }, { data: settings }] =
    await Promise.all([
      supabase
        .from("quotes")
        .select(
          "id, quote_number, status, subtotal, tax, total, valid_until, notes, created_at, customers(id, name, phone), jobs(id, job_number, title), companies:company_id(name)"
        )
        .eq("id", id)
        .single(),
      supabase
        .from("quote_items")
        .select("id, description, quantity, unit_price, total")
        .eq("quote_id", id)
        .order("position"),
      supabase
        .from("company_settings")
        .select("quote_terms, tax_rate")
        .eq("company_id", profile.companyId)
        .maybeSingle(),
    ]);

  if (!quoteData) notFound();
  const quote = quoteData as unknown as QuoteDetail;
  const items = itemsData ?? [];
  const meta = QUOTE_STATUS_META[quote.status];
  const quoteNumber = String(quote.quote_number ?? 0).padStart(4, "0");

  const waMessage = `Hola${quote.customers?.name ? ` ${quote.customers.name.split(" ")[0]}` : ""}! Te enviamos la cotización N°${quoteNumber} de ${quote.companies?.name ?? "nuestra empresa"} por ${formatCLP(quote.total)} (IVA incluido), válida hasta el ${formatDate(quote.valid_until)}. Cualquier duda quedamos atentos. ¡Gracias!`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/quotes"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Cotizaciones
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              Cotización #{quoteNumber}
            </h1>
            <Badge variant="outline" className={meta.className}>
              {meta.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Creada el {formatDate(quote.created_at)} · Válida hasta{" "}
            {formatDate(quote.valid_until)}
          </p>
        </div>
        <div className="flex gap-2">
          {quote.customers?.phone && (
            <Button
              variant="outline"
              render={
                <a
                  href={waLink(quote.customers.phone, waMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <MessageCircle className="size-4 text-ai" />
              Enviar por WhatsApp
            </Button>
          )}
          <Button
            render={
              <a
                href={`/api/quotes/${quote.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <Download className="size-4" />
            Descargar PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ítems</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descripción</TableHead>
                    <TableHead className="text-right">Cant.</TableHead>
                    <TableHead className="text-right">P. unitario</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((it) => (
                    <TableRow key={it.id}>
                      <TableCell>{it.description}</TableCell>
                      <TableCell className="tabular text-right">
                        {Number(it.quantity)}
                      </TableCell>
                      <TableCell className="tabular text-right">
                        {formatCLP(it.unit_price)}
                      </TableCell>
                      <TableCell className="tabular text-right">
                        {formatCLP(it.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Separator />
              <div className="ml-auto w-64 space-y-1 p-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Neto</span>
                  <span className="tabular">{formatCLP(quote.subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>IVA ({Number(settings?.tax_rate ?? 19)}%)</span>
                  <span className="tabular">{formatCLP(quote.tax)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold">
                  <span>Total</span>
                  <span className="tabular">{formatCLP(quote.total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {(quote.notes || settings?.quote_terms) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notas y condiciones</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                {quote.notes && (
                  <p className="whitespace-pre-wrap">{quote.notes}</p>
                )}
                {settings?.quote_terms && (
                  <p className="whitespace-pre-wrap text-xs">
                    {settings.quote_terms}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estado</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <QuoteStatusSelect quoteId={quote.id} status={quote.status} />
              <p className="text-xs text-muted-foreground">
                Al marcar &quot;Aceptada&quot;, la orden vinculada pasa a
                &quot;Aceptado&quot; con este monto.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cliente</CardTitle>
            </CardHeader>
            <CardContent>
              <Link
                href={`/customers/${quote.customers?.id}`}
                className="flex items-center gap-2 text-sm font-medium hover:text-primary"
              >
                <User className="size-4 text-muted-foreground" />
                {quote.customers?.name ?? "Cliente"}
              </Link>
            </CardContent>
          </Card>

          {quote.jobs && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Orden vinculada</CardTitle>
              </CardHeader>
              <CardContent>
                <Link
                  href={`/jobs/${quote.jobs.id}`}
                  className="flex items-center gap-2 text-sm font-medium hover:text-primary"
                >
                  <ClipboardList className="size-4 text-muted-foreground" />
                  #{String(quote.jobs.job_number).padStart(4, "0")} ·{" "}
                  {quote.jobs.title}
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
