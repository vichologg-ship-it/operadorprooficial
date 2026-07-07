"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { loadDemoData } from "@/app/(dashboard)/settings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatabaseZap, Loader2 } from "lucide-react";

export function DemoDataButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleLoad() {
    startTransition(async () => {
      const res = await loadDemoData();
      if (res.ok) {
        toast.success("Datos de ejemplo cargados");
        router.push("/dashboard");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <DatabaseZap className="size-4 text-muted-foreground" />
          Datos de ejemplo
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Carga clientes, trabajadores y órdenes de prueba para explorar el
          sistema o hacer una demo. Solo disponible con la empresa vacía.
        </p>
        <Button
          variant="outline"
          className="w-full"
          onClick={handleLoad}
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <DatabaseZap className="size-4" />
          )}
          Cargar datos de ejemplo
        </Button>
      </CardContent>
    </Card>
  );
}
