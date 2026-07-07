import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { QuoteBuilder } from "@/components/quotes/quote-builder";

export const metadata: Metadata = { title: "Nueva cotización" };

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string; job?: string }>;
}) {
  const profile = await requireManager();
  const { customer, job: jobParam } = await searchParams;
  const supabase = await createClient();

  const [customersRes, servicesRes, materialsRes, settingsRes, jobRes] =
    await Promise.all([
      supabase.from("customers").select("id, name").order("name").limit(500),
      supabase
        .from("services")
        .select("id, name, base_price")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("materials")
        .select("id, name, price")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("company_settings")
        .select("tax_rate")
        .eq("company_id", profile.companyId)
        .maybeSingle(),
      jobParam
        ? supabase
            .from("jobs")
            .select("id, title, customer_id")
            .eq("id", jobParam)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const job = jobRes.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/quotes"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Cotizaciones
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nueva cotización
        </h1>
        <p className="text-sm text-muted-foreground">
          Arma los ítems a mano, desde el catálogo, o deja que la IA haga el
          borrador.
        </p>
      </div>

      <QuoteBuilder
        customers={customersRes.data ?? []}
        services={(servicesRes.data ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          price: s.base_price,
        }))}
        materials={(materialsRes.data ?? []).map((m) => ({
          id: m.id,
          name: m.name,
          price: m.price,
        }))}
        taxRate={Number(settingsRes.data?.tax_rate ?? 19)}
        defaultCustomerId={job?.customer_id ?? customer}
        jobId={job?.id}
        jobTitle={job?.title}
      />
    </div>
  );
}
