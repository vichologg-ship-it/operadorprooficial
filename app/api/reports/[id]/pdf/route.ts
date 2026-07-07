import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { signedUrlMap } from "@/lib/storage";
import { formatDate } from "@/lib/format";
import { ReportPDF, type ReportPdfProps } from "@/lib/pdf/report-pdf";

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

  const { data: report } = await supabase
    .from("reports")
    .select(
      "id, job_id, summary, actions, materials_used, issues, recommendations, final_text, created_at, jobs(job_number, title, address, comuna, finished_at, customers(name), workers(name), companies:company_id(name, phone, email))"
    )
    .eq("id", id)
    .single();

  if (!report)
    return NextResponse.json(
      { error: "Reporte no encontrado." },
      { status: 404 }
    );

  type JobRel = {
    job_number: number;
    title: string;
    address: string | null;
    comuna: string | null;
    finished_at: string | null;
    customers: { name: string } | null;
    workers: { name: string } | null;
    companies: { name: string; phone: string | null; email: string | null } | null;
  };
  const job = (
    Array.isArray(report.jobs) ? report.jobs[0] : report.jobs
  ) as unknown as JobRel;

  // Fotos antes/después para el registro fotográfico (máx 4)
  const { data: photosData } = await supabase
    .from("job_photos")
    .select("storage_path, kind")
    .eq("job_id", report.job_id)
    .in("kind", ["antes", "despues"])
    .order("created_at")
    .limit(4);

  const photoRows = photosData ?? [];
  const urls = await signedUrlMap(
    supabase,
    "job-photos",
    photoRows.map((p) => p.storage_path)
  );
  const photos = photoRows
    .filter((p) => urls[p.storage_path])
    .map((p) => ({
      url: urls[p.storage_path],
      label: p.kind === "antes" ? "Antes" : "Después",
    }));

  const jobNumber = String(job?.job_number ?? 0).padStart(4, "0");

  const props: ReportPdfProps = {
    company: {
      name: job?.companies?.name ?? "OperadorPro",
      phone: job?.companies?.phone,
      email: job?.companies?.email,
    },
    job: {
      number: jobNumber,
      title: job?.title ?? "",
      address: job?.address
        ? `${job.address}${job.comuna ? `, ${job.comuna}` : ""}`
        : null,
      date: formatDate(job?.finished_at ?? report.created_at),
    },
    customer: { name: job?.customers?.name ?? "Cliente" },
    worker: job?.workers?.name ?? null,
    report: {
      summary: report.summary,
      actions: (report.actions as string[]) ?? [],
      materials:
        (report.materials_used as ReportPdfProps["report"]["materials"]) ?? [],
      issues: (report.issues as string[]) ?? [],
      recommendations: (report.recommendations as string[]) ?? [],
      finalText: report.final_text,
    },
    photos,
  };

  try {
    let buffer: Buffer;
    try {
      buffer = await renderToBuffer(ReportPDF(props));
    } catch {
      // Si alguna foto remota falla, se genera el PDF sin fotos.
      buffer = await renderToBuffer(ReportPDF({ ...props, photos: [] }));
    }

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="reporte-${jobNumber}.pdf"`,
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
