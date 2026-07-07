import { requireManager } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { ROLE_LABELS } from "@/types";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireManager();

  return (
    <div className="flex min-h-dvh">
      <Sidebar companyName={profile.companyName} />
      <div className="flex min-w-0 flex-1 flex-col md:pl-60">
        <Header
          fullName={profile.fullName}
          roleLabel={ROLE_LABELS[profile.role]}
          companyName={profile.companyName}
        />
        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
