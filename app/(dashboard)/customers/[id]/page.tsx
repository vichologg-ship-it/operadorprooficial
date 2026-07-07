import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import type { JobStatus } from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import {
  CustomerFormDialog,
  type CustomerFormData,
} from "@/components/customers/customer-form-dialog";
import { CustomerAiSummary } from "@/components/customers/customer-ai-summary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Cliente" };

const TYPE_LABELS: Record<string, string> = {
  persona: "Persona",
  empresa: "Empresa",
  edificio: "Edificio",
};

type CustomerJob = {
  id: string;
  job_number: number;
  title: string;
  status: JobStatus;
  amount: number | null;
  created_at: string;
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireManager();
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase
    .from("customers")
    .select(
      "id, name, phone, email, address, comuna, customer_type, notes, ai_summary, created_at"
    )
    .eq("id", id)
    .single();

  if (!customer) notFound();

  const { data: jobsData } = await supabase
    .from("jobs")
    .select("id, job_number, title, status, amount, created_at")
    .eq("customer_id", id)
    .order("created_at", { ascending: false });

  const jobs = (jobsData ?? []) as unknown as CustomerJob[];
  const totalPaid = jobs
    .filter((j) => j.status === "cobrado")
    .reduce((s, j) => s + (j.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Clientes
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {customer.name}
            </h1>
            <Badge variant="secondary" className="font-normal">
              {TYPE_LABELS[customer.customer_type] ?? customer.customer_type}
            </Badge>
          </div>
        </div>
        <div className="flex gap-2">
          {customer.phone && (
            <Button
              variant="outline"
              render={
                <a
                  href={waLink(customer.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <MessageCircle className="size-4 text-ai" />
              WhatsApp
            </Button>
          )}
          <CustomerFormDialog
            customer={customer as CustomerFormData}
            trigger={
              <Button variant="outline">
                <Pencil className="size-4" />
                Editar
              </Button>
            }
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Datos de contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                {customer.phone ?? "Sin teléfono"}
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                {customer.email ?? "Sin correo"}
              </p>
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {customer.address ?? "Sin dirección"}
                  {customer.comuna ? `, ${customer.comuna}` : ""}
                </span>
              </p>
              <p className="pt-1 text-xs text-muted-foreground">
                Cliente desde {formatDate(customer.created_at)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Trabajos</p>
                <p className="tabular text-xl font-semibold">{jobs.length}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total cobrado</p>
                <p className="tabular text-xl font-semibold text-ai">
                  {formatCLP(totalPaid)}
                </p>
              </div>
            </CardContent>
          </Card>

          <CustomerAiSummary
            customerId={customer.id}
            summary={customer.ai_summary}
            hasJobs={jobs.length > 0}
          />

          {customer.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notas internas</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {customer.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Historial de trabajos</CardTitle>
            <Button
              size="sm"
              render={<Link href={`/jobs/new?customer=${customer.id}`} />}
            >
              Nueva orden
            </Button>
          </CardHeader>
          <CardContent>
            {jobs.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <ClipboardList className="size-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  Este cliente aún no tiene trabajos.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {jobs.map((job) => (
                  <li key={job.id}>
                    <Link
                      href={`/jobs/${job.id}`}
                      className="-mx-2 flex items-center gap-4 rounded-md px-2 py-3 transition-colors hover:bg-secondary/40"
                    >
                      <span className="tabular w-14 shrink-0 text-xs text-muted-foreground">
                        #{String(job.job_number).padStart(4, "0")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {job.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(job.created_at)}
                        </p>
                      </div>
                      <span className="tabular hidden text-sm text-muted-foreground sm:block">
                        {formatCLP(job.amount)}
                      </span>
                      <JobStatusBadge status={job.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
