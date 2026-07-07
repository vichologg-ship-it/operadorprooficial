import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  ClipboardList,
  FileText,
  Timer,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { formatCLP, formatDate } from "@/lib/format";
import { ACTIVE_JOB_STATUSES, type JobStatus } from "@/types";
import { JobStatusBadge } from "@/components/jobs/job-status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Dashboard" };

type RecentJob = {
  id: string;
  job_number: number;
  title: string;
  status: JobStatus;
  created_at: string;
  customers: { name: string } | null;
};

export default async function DashboardPage() {
  const profile = await requireManager();
  const supabase = await createClient();

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000);
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const [
    activeRes,
    quoteRes,
    paidRes,
    recentRes,
    quotesStatsRes,
    workerStatsRes,
    trendRes,
  ] = await Promise.all([
    supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .in("status", ACTIVE_JOB_STATUSES),
    supabase
      .from("quotes")
      .select("id", { count: "exact", head: true })
      .eq("status", "enviada"),
    supabase
      .from("jobs")
      .select("amount")
      .not("paid_at", "is", null)
      .gte("paid_at", monthStart.toISOString()),
    supabase
      .from("jobs")
      .select("id, job_number, title, status, created_at, customers(name)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("quotes")
      .select("status")
      .gte("created_at", ninetyDaysAgo.toISOString())
      .limit(500),
    supabase
      .from("jobs")
      .select("workers(name)")
      .in("status", ["terminado", "cobrado"])
      .gte("finished_at", monthStart.toISOString())
      .limit(500),
    supabase
      .from("jobs")
      .select("amount, paid_at")
      .not("paid_at", "is", null)
      .gte("paid_at", sixMonthsAgo.toISOString())
      .limit(1000),
  ]);

  // Tasa de aceptación de cotizaciones (últimos 90 días)
  const qStats = { aceptada: 0, rechazada: 0, vencida: 0, enviada: 0, borrador: 0 };
  for (const q of quotesStatsRes.data ?? []) {
    const s = q.status as keyof typeof qStats;
    if (s in qStats) qStats[s] += 1;
  }
  const answered = qStats.aceptada + qStats.rechazada + qStats.vencida;
  const acceptanceRate =
    answered > 0 ? Math.round((qStats.aceptada / answered) * 100) : null;

  // Ranking de técnicos del mes
  const workerCounts = new Map<string, number>();
  for (const row of workerStatsRes.data ?? []) {
    const rel = row.workers as { name: string } | { name: string }[] | null;
    const name = (Array.isArray(rel) ? rel[0]?.name : rel?.name) ?? null;
    if (name) workerCounts.set(name, (workerCounts.get(name) ?? 0) + 1);
  }
  const topWorkers = [...workerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  // Tendencia de ingresos: últimos 6 meses
  const monthKeys: string[] = [];
  const monthLabels: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    monthLabels.push(
      new Intl.DateTimeFormat("es-CL", { month: "short" }).format(d)
    );
  }
  const trend = monthKeys.map(() => 0);
  for (const j of trendRes.data ?? []) {
    if (!j.paid_at) continue;
    const key = j.paid_at.slice(0, 7);
    const idx = monthKeys.indexOf(key);
    if (idx >= 0) trend[idx] += j.amount ?? 0;
  }
  const trendMax = Math.max(...trend, 1);

  const activeJobs = activeRes.count ?? 0;
  const pendingQuotes = quoteRes.count ?? 0;
  const monthRevenue = (paidRes.data ?? []).reduce(
    (sum, j) => sum + (j.amount ?? 0),
    0
  );
  const recentJobs = (recentRes.data ?? []) as unknown as RecentJob[];
  const unassigned = recentJobs.filter(
    (j) => j.status === "nuevo" || j.status === "por_cotizar"
  ).length;

  const firstName = profile.fullName.split(" ")[0];

  const stats = [
    {
      title: "Trabajos activos",
      value: String(activeJobs),
      icon: ClipboardList,
      accent: "text-primary",
    },
    {
      title: "Ingresos del mes",
      value: formatCLP(monthRevenue),
      icon: Banknote,
      accent: "text-ai",
    },
    {
      title: "Cotizaciones enviadas",
      value: String(pendingQuotes),
      icon: FileText,
      accent: "text-sky-400",
    },
    {
      title: "Por atender",
      value: String(unassigned),
      icon: Timer,
      accent: "text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Hola, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Así va {profile.companyName ?? "tu empresa"} hoy.
          </p>
        </div>
        <Button render={<Link href="/jobs/new" />}>
          Nueva orden
          <ArrowRight className="size-4" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <stat.icon className={`size-4 ${stat.accent}`} />
            </CardHeader>
            <CardContent>
              <p className="tabular text-2xl font-semibold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Cotizaciones (90 días)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <p className="tabular text-2xl font-semibold">
              {acceptanceRate !== null ? `${acceptanceRate}%` : "—"}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                de aceptación
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {qStats.aceptada} aceptada{qStats.aceptada !== 1 ? "s" : ""} ·{" "}
              {qStats.rechazada + qStats.vencida} perdida
              {qStats.rechazada + qStats.vencida !== 1 ? "s" : ""} ·{" "}
              {qStats.enviada} esperando respuesta
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Técnicos del mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topWorkers.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                Sin trabajos terminados este mes.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {topWorkers.map(([name, count], i) => (
                  <li
                    key={name}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className={i === 0 ? "font-medium" : ""}>
                      {i === 0 ? "🏆 " : ""}
                      {name}
                    </span>
                    <span className="tabular text-muted-foreground">
                      {count} trabajo{count !== 1 ? "s" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ingresos últimos 6 meses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-20 items-end gap-1.5">
              {trend.map((value, i) => (
                <div
                  key={i}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <div
                    className="w-full rounded-t bg-primary/70 transition-all"
                    style={{
                      height: `${Math.max(4, Math.round((value / trendMax) * 64))}px`,
                    }}
                    title={formatCLP(value)}
                  />
                  <span className="text-[10px] text-muted-foreground">
                    {monthLabels[i]}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Trabajos recientes</CardTitle>
          <Button variant="ghost" size="sm" render={<Link href="/jobs" />}>
            Ver todos
            <ArrowRight className="size-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {recentJobs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <ClipboardList className="size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                Aún no hay trabajos. Crea la primera orden para partir.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentJobs.map((job) => (
                <li key={job.id}>
                  <Link
                    href={`/jobs/${job.id}`}
                    className="flex items-center gap-4 py-3 transition-colors hover:bg-secondary/40 -mx-2 rounded-md px-2"
                  >
                    <span className="tabular w-14 shrink-0 text-xs text-muted-foreground">
                      #{String(job.job_number).padStart(4, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {job.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {job.customers?.name ?? "Sin cliente"} ·{" "}
                        {formatDate(job.created_at)}
                      </p>
                    </div>
                    <JobStatusBadge status={job.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
