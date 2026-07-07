import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  companyName: z.string().trim().min(2, "Nombre de empresa muy corto").max(120),
  fullName: z.string().trim().min(2, "Tu nombre es muy corto").max(120),
  email: z.string().trim().email("Correo inválido").max(120),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72),
});

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
}

export async function POST(request: Request) {
  // Rate limit global del endpoint público (anti-abuso básico)
  const rl = rateLimit("onboarding:global", 20, 60_000);
  if (!rl.ok)
    return NextResponse.json(
      { error: "Demasiados registros. Intenta en un minuto." },
      { status: 429 }
    );

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  const { companyName, fullName, email, password } = parsed.data;

  const admin = createAdminClient();

  // Slug único
  const base = slugify(companyName) || "empresa";
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const { data: taken } = await admin
      .from("companies")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!taken) break;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // 1. Usuario de Auth
  const { data: created, error: userError } = await admin.auth.admin.createUser(
    { email, password, email_confirm: true }
  );
  if (userError) {
    const exists = /already/i.test(userError.message);
    return NextResponse.json(
      {
        error: exists
          ? "Ese correo ya tiene una cuenta. Inicia sesión."
          : "No se pudo crear la cuenta.",
      },
      { status: exists ? 409 : 500 }
    );
  }
  const userId = created.user.id;

  // 2. Empresa + configuración + perfil owner (rollback si algo falla)
  const { data: company, error: companyError } = await admin
    .from("companies")
    .insert({ name: companyName, slug, plan: "trial" })
    .select("id")
    .single();

  if (companyError || !company) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "No se pudo crear la empresa." },
      { status: 500 }
    );
  }

  const [{ error: settingsError }, { error: profileError }] =
    await Promise.all([
      admin.from("company_settings").insert({ company_id: company.id }),
      admin.from("profiles").insert({
        id: userId,
        company_id: company.id,
        role: "owner",
        full_name: fullName,
      }),
    ]);

  if (settingsError || profileError) {
    await admin.from("companies").delete().eq("id", company.id);
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "No se pudo completar el registro." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
