import type { Metadata } from "next";
import Link from "next/link";
import { Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-500/25">
          <Zap className="size-6 text-white" fill="currentColor" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            OperadorPro <span className="text-ai">IA</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            El jefe digital de tu empresa de servicios
          </p>
        </div>
      </div>

      <Card className="border-border/80 shadow-2xl shadow-black/40">
        <CardContent className="pt-6">
          <LoginForm />
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        ¿Empresa nueva?{" "}
        <Link href="/register" className="text-primary hover:underline">
          Crea tu cuenta gratis
        </Link>
        <br />
        ¿Eres técnico? Pide acceso al dueño de tu empresa.
      </p>
    </div>
  );
}
