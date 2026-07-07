"use client";

import { useRouter } from "next/navigation";
import { LogOut, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function WorkerTopBar({ fullName }: { fullName: string }) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between px-4">
      <div className="flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700">
          <Zap className="size-3.5 text-white" fill="currentColor" />
        </span>
        <div>
          <p className="text-sm font-semibold leading-none">
            OperadorPro <span className="text-ai">IA</span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {fullName}
          </p>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleSignOut}
        aria-label="Cerrar sesión"
      >
        <LogOut className="size-4 text-muted-foreground" />
      </Button>
    </header>
  );
}
