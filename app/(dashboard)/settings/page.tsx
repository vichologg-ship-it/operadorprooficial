import type { Metadata } from "next";
import { ScrollText, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { AI_MODEL } from "@/lib/ai/client";
import {
  SettingsPanel,
  type SettingsData,
} from "@/components/settings/settings-panel";
import { TeamPanel, type TeamMember } from "@/components/settings/team-panel";
import { DemoDataButton } from "@/components/settings/demo-data-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Configuración" };

const AUDIT_LABELS: Record<string, string> = {
  "customer.created": "creó un cliente",
  "customer.updated": "editó un cliente",
  "worker.created": "registró un trabajador",
  "worker.updated": "editó un trabajador",
  "job.created": "creó una orden",
  "job.status_changed": "cambió el estado de una orden",
  "job.assigned": "asignó una orden",
  "quote.created": "creó una cotización",
  "quote.status_changed": "cambió el estado de una cotización",
  "report.approved": "aprobó un reporte",
  "settings.updated": "actualizó la configuración",
};

export default async function SettingsPage() {
  const profile = await requireManager();
  const supabase = await createClient();

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [
    { data: company },
    { data: settings },
    { count: aiUsed },
    { data: auditData },
    { data: teamData },
    { data: unlinkedData },
    { count: customerCount },
  ] = await Promise.all([
    supabase
      .from("companies")
      .select("name, rut, phone, email, address, plan")
      .eq("id", profile.companyId)
      .single(),
    supabase
      .from("company_settings")
      .select(
        "whatsapp_phone, google_review_url, quote_terms, quote_validity_days, tax_rate, ai_monthly_limit"
      )
      .eq("company_id", profile.companyId)
      .maybeSingle(),
    // RLS: solo el owner puede leer ai_logs; para admin devuelve 0
    supabase
      .from("ai_logs")
      .select("id", { count: "exact", head: true })
      .eq("status", "ok")
      .gte("created_at", monthStart.toISOString()),
    // RLS: solo el owner ve la auditoría
    supabase
      .from("audit_logs")
      .select("id, action, created_at, profiles:actor_id(full_name)")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("profiles")
      .select("id, full_name, role, is_active")
      .order("role")
      .order("full_name"),
    supabase
      .from("workers")
      .select("id, name")
      .is("profile_id", null)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true }),
  ]);

  const data: SettingsData = {
    company: {
      name: company?.name ?? "",
      rut: company?.rut ?? null,
      phone: company?.phone ?? null,
      email: company?.email ?? null,
      address: company?.address ?? null,
    },
    settings: {
      whatsapp_phone: settings?.whatsapp_phone ?? null,
      google_review_url: settings?.google_review_url ?? null,
      quote_terms: settings?.quote_terms ?? null,
      quote_validity_days: settings?.quote_validity_days ?? 15,
      tax_rate: Number(settings?.tax_rate ?? 19),
    },
  };

  const isOwner = profile.role === "owner";
  const aiLimit = settings?.ai_monthly_limit ?? 200;
  const audit = (auditData ?? []) as unknown as {
    id: string;
    action: string;
    created_at: string;
    profiles: { full_name: string } | null;
  }[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Configuración
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {company?.name} · Plan {company?.plan ?? "trial"}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsPanel data={data} canEdit={isOwner} />
        </div>

        <div className="space-y-6">
          <TeamPanel
            members={(teamData ?? []) as TeamMember[]}
            unlinkedWorkers={unlinkedData ?? []}
            currentUserId={profile.userId}
            isOwner={isOwner}
          />

          {isOwner && (customerCount ?? 0) === 0 && <DemoDataButton />}

          {isOwner && (
            <Card className="border-ai/25">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="size-4 text-ai" />
                  Uso de IA este mes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="tabular text-2xl font-semibold">
                  {aiUsed ?? 0}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / {aiLimit} llamadas
                  </span>
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-ai transition-all"
                    style={{
                      width: `${Math.min(100, Math.round(((aiUsed ?? 0) / aiLimit) * 100))}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Modelo: {AI_MODEL}. Incluye reportes, cotizaciones, mensajes
                  y análisis.
                </p>
              </CardContent>
            </Card>
          )}

          {isOwner && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ScrollText className="size-4 text-muted-foreground" />
                  Actividad reciente
                </CardTitle>
              </CardHeader>
              <CardContent>
                {audit.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    Sin actividad registrada.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {audit.map((a) => (
                      <li key={a.id} className="text-sm">
                        <span className="font-medium">
                          {a.profiles?.full_name ?? "Alguien"}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {AUDIT_LABELS[a.action] ?? a.action}
                        </span>
                        <p className="text-xs text-muted-foreground/70">
                          {formatDateTime(a.created_at)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
