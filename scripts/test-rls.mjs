/**
 * Test de aislamiento RLS entre empresas.
 *
 * Crea dos empresas de prueba (A y B) con un usuario cada una, inserta
 * datos en ambas, y verifica que el usuario de A NO puede ver ni tocar
 * los datos de B. Limpia todo al final.
 *
 * Uso (con .env.local con credenciales reales):
 *   node scripts/test-rls.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || URL.includes("placeholder")) {
  console.error("❌ Configura .env.local con tu proyecto Supabase real primero.");
  process.exit(1);
}

const admin = createClient(URL, SERVICE, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let passed = 0;
let failed = 0;
function check(name, ok, extra = "") {
  if (ok) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ❌ ${name}${extra ? ` — ${extra}` : ""}`);
  }
}

const suffix = randomUUID().slice(0, 8);
const cleanup = { companies: [], users: [] };

async function makeCompany(letter) {
  const { data: company, error } = await admin
    .from("companies")
    .insert({ name: `TestRLS ${letter} ${suffix}`, slug: `test-rls-${letter}-${suffix}` })
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear empresa ${letter}: ${error.message}`);
  cleanup.companies.push(company.id);

  const email = `test-rls-${letter}-${suffix}@example.com`;
  const password = `Test-${suffix}-${letter}!`;
  const { data: user, error: uErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (uErr) throw new Error(`No se pudo crear usuario ${letter}: ${uErr.message}`);
  cleanup.users.push(user.user.id);

  await admin.from("profiles").insert({
    id: user.user.id,
    company_id: company.id,
    role: "owner",
    full_name: `Owner ${letter}`,
  });

  const { data: customer } = await admin
    .from("customers")
    .insert({ company_id: company.id, name: `Cliente secreto ${letter}` })
    .select("id")
    .single();

  const { data: job } = await admin
    .from("jobs")
    .insert({
      company_id: company.id,
      customer_id: customer.id,
      title: `Trabajo secreto ${letter}`,
      amount: 999999,
    })
    .select("id")
    .single();

  return { companyId: company.id, email, password, customerId: customer.id, jobId: job.id };
}

async function main() {
  console.log("🔒 Test de aislamiento RLS entre empresas\n");

  const A = await makeCompany("A");
  const B = await makeCompany("B");

  // Cliente con sesión del usuario A (anon key + login real)
  const clientA = createClient(URL, ANON, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: loginErr } = await clientA.auth.signInWithPassword({
    email: A.email,
    password: A.password,
  });
  if (loginErr) throw new Error(`Login de prueba falló: ${loginErr.message}`);

  console.log("Como usuario de la empresa A:");

  // 1. Ve sus propios datos
  const { data: ownCustomers } = await clientA.from("customers").select("id, name");
  check(
    "ve su propio cliente",
    (ownCustomers ?? []).some((c) => c.id === A.customerId)
  );

  // 2. El listado NO incluye datos de B
  check(
    "el listado NO incluye clientes de B",
    !(ownCustomers ?? []).some((c) => c.id === B.customerId)
  );

  // 3. Acceso directo por id al cliente de B → vacío
  const { data: crossCustomer } = await clientA
    .from("customers")
    .select("id")
    .eq("id", B.customerId)
    .maybeSingle();
  check("no puede leer un cliente de B por id", crossCustomer === null);

  // 4. Acceso directo al trabajo de B → vacío
  const { data: crossJob } = await clientA
    .from("jobs")
    .select("id, amount")
    .eq("id", B.jobId)
    .maybeSingle();
  check("no puede leer un trabajo de B por id", crossJob === null);

  // 5. Insertar un cliente EN la empresa B → rechazado
  const { error: insertErr } = await clientA
    .from("customers")
    .insert({ company_id: B.companyId, name: "Intruso" });
  check("no puede insertar clientes en B", insertErr !== null);

  // 6. Editar el trabajo de B → 0 filas afectadas
  const { data: updData } = await clientA
    .from("jobs")
    .update({ amount: 1 })
    .eq("id", B.jobId)
    .select("id");
  check("no puede editar trabajos de B", (updData ?? []).length === 0);

  // 7. Verificación final: el trabajo de B sigue intacto
  const { data: intact } = await admin
    .from("jobs")
    .select("amount")
    .eq("id", B.jobId)
    .single();
  check("los datos de B quedaron intactos", intact?.amount === 999999);

  console.log(`\nResultado: ${passed} OK, ${failed} fallo${failed !== 1 ? "s" : ""}`);
  if (failed > 0) {
    console.log("⚠️  HAY FUGAS ENTRE EMPRESAS — revisar supabase/02-rls.sql");
  } else {
    console.log("✅ Aislamiento multiempresa verificado.");
  }
  process.exitCode = failed > 0 ? 1 : 0;
}

async function cleanupAll() {
  for (const id of cleanup.users) {
    await admin.auth.admin.deleteUser(id).catch(() => {});
  }
  for (const id of cleanup.companies) {
    await admin.from("companies").delete().eq("id", id).catch(() => {});
  }
}

main()
  .catch((err) => {
    console.error("❌", err.message);
    process.exitCode = 1;
  })
  .finally(cleanupAll);
