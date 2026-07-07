import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { Role } from "@/types";

export type SessionProfile = {
  userId: string;
  companyId: string;
  role: Role;
  fullName: string;
  companyName: string | null;
  email: string | null;
};

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("company_id, role, full_name, is_active, companies(name)")
    .eq("id", user.id)
    .single();

  if (!data || !data.is_active) return null;

  const company = Array.isArray(data.companies)
    ? data.companies[0]
    : data.companies;

  return {
    userId: user.id,
    companyId: data.company_id,
    role: data.role as Role,
    fullName: data.full_name,
    companyName: (company as { name: string } | null)?.name ?? null,
    email: user.email ?? null,
  };
}

/** Guard para el panel de gestión: owner y admin. Workers van a /worker. */
export async function requireManager(): Promise<SessionProfile> {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  if (profile.role === "worker") redirect("/worker");
  return profile;
}

/** Guard para el panel de terreno: cualquier usuario autenticado. */
export async function requireUser(): Promise<SessionProfile> {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  return profile;
}
