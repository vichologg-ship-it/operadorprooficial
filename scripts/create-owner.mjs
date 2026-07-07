/**
 * Crea el usuario OWNER y lo vincula a la empresa demo "ClimaSur Servicios".
 *
 * Uso (con .env.local ya configurado con credenciales reales):
 *   node scripts/create-owner.mjs
 *   node scripts/create-owner.mjs otro@correo.cl otraClave "Otro Nombre"
 *
 * ⚠️ Cambia la contraseña después del primer login.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Carga .env.local manualmente (sin depender de dotenv)
const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const EMAIL = process.argv[2] ?? "vicholo.gg@gmail.com";
const PASSWORD = process.argv[3] ?? "victoria1825";
const FULL_NAME = process.argv[4] ?? "Vicho";

if (!URL || URL.includes("placeholder") || !SERVICE_KEY || SERVICE_KEY.includes("placeholder")) {
  console.error(
    "❌ .env.local todavía tiene placeholders.\n" +
      "   1. Crea tu proyecto en https://supabase.com\n" +
      "   2. Ejecuta los SQL de ../supabase/ (01, 02, 03) en el SQL Editor\n" +
      "   3. Pega NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY en .env.local\n" +
      "   4. Vuelve a correr: node scripts/create-owner.mjs"
  );
  process.exit(1);
}

const admin = createClient(URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  // 1. Empresa: usa ClimaSur del seed, o la crea si no existe
  let { data: company } = await admin
    .from("companies")
    .select("id, name")
    .eq("slug", "climasur")
    .maybeSingle();

  if (!company) {
    const { data: created, error } = await admin
      .from("companies")
      .insert({ name: "ClimaSur Servicios", slug: "climasur", plan: "pro" })
      .select("id, name")
      .single();
    if (error) throw new Error(`No se pudo crear la empresa: ${error.message}`);
    company = created;
    await admin.from("company_settings").insert({ company_id: company.id });
    console.log("✔ Empresa creada:", company.name);
  } else {
    console.log("✔ Empresa encontrada:", company.name);
  }

  // 2. Usuario de Auth (confirmado, sin email de verificación)
  let userId;
  const { data: createdUser, error: userError } =
    await admin.auth.admin.createUser({
      email: EMAIL,
      password: PASSWORD,
      email_confirm: true,
    });

  if (userError) {
    if (/already/i.test(userError.message)) {
      const { data: list } = await admin.auth.admin.listUsers();
      const existing = list?.users?.find(
        (u) => u.email?.toLowerCase() === EMAIL.toLowerCase()
      );
      if (!existing) throw new Error(userError.message);
      userId = existing.id;
      await admin.auth.admin.updateUserById(userId, { password: PASSWORD });
      console.log("✔ Usuario ya existía; contraseña actualizada.");
    } else {
      throw new Error(`No se pudo crear el usuario: ${userError.message}`);
    }
  } else {
    userId = createdUser.user.id;
    console.log("✔ Usuario creado:", EMAIL);
  }

  // 3. Perfil owner vinculado a la empresa
  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId,
    company_id: company.id,
    role: "owner",
    full_name: FULL_NAME,
    is_active: true,
  });
  if (profileError)
    throw new Error(`No se pudo crear el perfil: ${profileError.message}`);

  console.log(`✔ Perfil owner listo (${FULL_NAME} @ ${company.name})`);
  console.log("\n✅ Todo listo. Entra en http://localhost:3000/login con:");
  console.log(`   ${EMAIL} / ${PASSWORD}`);
  console.log("   (cambia la contraseña después del primer login)");
}

main().catch((err) => {
  console.error("❌", err.message);
  process.exit(1);
});
