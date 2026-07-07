import { requireUser } from "@/lib/auth";
import { WorkerTopBar } from "@/components/worker/worker-top-bar";

export default async function WorkerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireUser();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <WorkerTopBar fullName={profile.fullName} />
      <main className="flex-1 px-4 pb-24 pt-4">{children}</main>
    </div>
  );
}
