import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { QuotePDF, type QuotePdfProps } from "@/lib/pdf/quote-pdf";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const profile = await getSessionProfile();
  if (!profile || profile.role === "worker")
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const { id } = await params;
  const supabase = await createClient();

  const [{ data: quote }, { data: items }, { data: settings }] =
    await Promise.all([
      supabase
        .from("quotes")
        .select(
          "id, quote_number, subtotal, tax, total, valid_until, notes, created_at, customers(name), companies:company_id(name, phone, email)"
        )
        .eq("id", id)
        .single(),
      supabase
        .from("quote_items")
        .select("description, quantity, unit_price, total")
        .eq("quote_id", id)
        .order("position"),
      supabase
        .from("company_settings")
        .select("quote_terms, tax_rate")
        .eq("company_id", profile.companyId)
        .maybeSingle(),
    ]);

  if (!quote)
    return NextResponse.json(
      { error: "Cotización no encontrada." },
      { status: 404 }
    );

  type Rel<T> = T | T[] | null;
  const rel = <T,>(r: Rel<T>): T | null => (Array.isArray(r) ? r[0] ?? null : r);

  const company = rel(
    quote.companies as Rel<{ name: string; phone: string | null; email: string | null }>
  );
  const customer = rel(quote.customers as Rel<{ name: string }>);
  const quoteNumber = String(quote.quote_number ?? 0).padStart(4, "0");

  const props: QuotePdfProps = {
    company: {
      name: company?.name ?? "OperadorPro",
      phone: company?.phone,
      email: company?.email,
    },
    quote: {
      number: quoteNumber,
      date: formatDate(quote.created_at),
      validUntil: formatDate(quote.valid_until),
      subtotal: formatCLP(quote.subtotal),
      taxLabel: `IVA (${Number(settings?.tax_rate ?? 19)}%)`,
      tax: formatCLP(quote.tax),
      total: formatCLP(quote.total),
      notes: quote.notes,
      terms: settings?.quote_terms ?? null,
    },
    customer: { name: customer?.name ?? "Cliente" },
    items: (items ?? []).map((it) => ({
      description: it.description,
      quantity: String(Number(it.quantity)),
      unitPrice: formatCLP(it.unit_price),
      total: formatCLP(it.total),
    })),
  };

  try {
    const buffer = await renderToBuffer(QuotePDF(props));
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="cotizacion-${quoteNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo generar el PDF." },
      { status: 500 }
    );
  }
}
