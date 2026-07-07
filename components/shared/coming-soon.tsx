import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <Construction className="size-9 text-muted-foreground/40" />
          <div>
            <p className="font-medium">Este módulo se construye en {phase}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ver docs/03-plan-construccion.md para el plan completo.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
