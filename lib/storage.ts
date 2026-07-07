import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Firma un lote de paths de un bucket privado y devuelve un mapa
 * path → URL firmada (1 hora por defecto).
 */
export async function signedUrlMap(
  supabase: SupabaseClient,
  bucket: string,
  paths: string[],
  expiresIn = 3600
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await supabase.storage
    .from(bucket)
    .createSignedUrls(paths, expiresIn);
  const map: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.signedUrl && item.path) map[item.path] = item.signedUrl;
  }
  return map;
}
