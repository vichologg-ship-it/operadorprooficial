import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { JobForm } from "@/components/jobs/job-form";

export const metadata: Metadata = { title: "Nueva orden" };

export default async function NewJobPage({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string }>;
}) {
  await requireManager();
  const { customer } = await searchParams;
  const supabase = await createClient();

  const [customersRes, servicesRes, workersRes] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, phone")
      .order("name")
      .limit(500),
    supabase
      .from("services")
      .select("id, name, base_price")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("workers")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Trabajos
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nueva orden</h1>
        <p className="text-sm text-muted-foreground">
          Crea la orden a partir de lo que te pidió el cliente por WhatsApp o
          teléfono.
        </p>
      </div>

      <JobForm
        customers={customersRes.data ?? []}
        services={servicesRes.data ?? []}
        workers={workersRes.data ?? []}
        defaultCustomerId={customer}
      />
    </div>
  );
}
