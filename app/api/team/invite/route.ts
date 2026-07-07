import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  email: z.string().trim().email("Correo inválido").max(120),
  fullName: z.string().trim().min(2, "Nombre muy corto").max(120),
  role: z.enum(["admin", "worker"]),
  workerId: z.string().uuid().optional().or(z.literal("")),
});

/** Contraseña temporal legible: 3 bloques de 4 caracteres. */
function tempPassword(): string {
  const raw = randomBytes(9).toString("base64url").replace(/[-_]/g, "x");
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export async function POST(request: Request) {
  const profile = await getSessionProfile();
  if (!profile || profile.role !== "owner")
    return NextResponse.json(
      { error: "Solo el dueño puede invitar al equipo." },
      { status: 401 }
    );

  const rl = rateLimit(`invite:${profile.userId}`, 10, 60_000);
  if (!rl.ok)
    return NextResponse.json(
      { error: `Demasiadas invitaciones. Intenta en ${rl.retryAfterSecs}s.` },
      { status: 429 }
    );

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  const { email, fullName, role, workerId } = parsed.data;

  const admin = createAdminClient();
  const password = tempPassword();

  const { data: created, error: userError } = await admin.auth.admin.createUser(
    { email, password, email_confirm: true }
  );
  if (userError) {
    const exists = /already/i.test(userError.message);
    return NextResponse.json(
      {
        error: exists
          ? "Ese correo ya tiene una cuenta en el sistema."
          : "No se pudo crear el usuario.",
      },
      { status: exists ? 409 : 500 }
    );
  }
  const userId = created.user.id;

  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    company_id: profile.companyId,
    role,
    full_name: fullName,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "No se pudo crear el perfil." },
      { status: 500 }
    );
  }

  // Técnico: vincular a su registro de trabajador (o crearlo)
  if (role === "worker") {
    if (workerId) {
      const { error } = await admin
        .from("workers")
        .update({ profile_id: userId })
        .eq("id", workerId)
        .eq("company_id", profile.companyId)
        .is("profile_id", null);
      if (error)
        return NextResponse.json(
          { error: "El usuario se creó, pero no se pudo vincular al trabajador." },
          { status: 500 }
        );
    } else {
      await admin.from("workers").insert({
        company_id: profile.companyId,
        profile_id: userId,
        name: fullName,
      });
    }
  }

  const supabase = await createClient();
  await logAudit(supabase, {
    companyId: profile.companyId,
    actorId: profile.userId,
    action: "team.invited",
    entity: "profiles",
    entityId: userId,
    detail: { email, role },
  });

  return NextResponse.json({ ok: true, email, password });
}
