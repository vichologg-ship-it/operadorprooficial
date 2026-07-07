import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente con service role: salta RLS. Usar SOLO en el server para
 * operaciones controladas (onboarding, ai_logs, PDFs). Nunca importar
 * desde componentes cliente — `server-only` lo garantiza en build.
 */
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
