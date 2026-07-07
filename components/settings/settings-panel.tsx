"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateCompanySettings } from "@/app/(dashboard)/settings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";

export type SettingsData = {
  company: {
    name: string;
    rut: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  settings: {
    whatsapp_phone: string | null;
    google_review_url: string | null;
    quote_terms: string | null;
    quote_validity_days: number;
    tax_rate: number;
  };
};

export function SettingsPanel({
  data,
  canEdit,
}: {
  data: SettingsData;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = Object.fromEntries(fd.entries());
    startTransition(async () => {
      const res = await updateCompanySettings(input);
      if (res.ok) {
        toast.success("Configuración guardada");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Empresa</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre *</Label>
            <Input
              id="name"
              name="name"
              defaultValue={data.company.name}
              disabled={!canEdit}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rut">RUT</Label>
            <Input
              id="rut"
              name="rut"
              defaultValue={data.company.rut ?? ""}
              disabled={!canEdit}
              placeholder="77.123.456-7"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Teléfono</Label>
            <Input
              id="phone"
              name="phone"
              defaultValue={data.company.phone ?? ""}
              disabled={!canEdit}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={data.company.email ?? ""}
              disabled={!canEdit}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="address">Dirección</Label>
            <Input
              id="address"
              name="address"
              defaultValue={data.company.address ?? ""}
              disabled={!canEdit}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">WhatsApp y reseñas</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="whatsapp_phone">WhatsApp de la empresa</Label>
            <Input
              id="whatsapp_phone"
              name="whatsapp_phone"
              defaultValue={data.settings.whatsapp_phone ?? ""}
              disabled={!canEdit}
              placeholder="+56 9 ..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="google_review_url">Link de reseñas Google</Label>
            <Input
              id="google_review_url"
              name="google_review_url"
              defaultValue={data.settings.google_review_url ?? ""}
              disabled={!canEdit}
              placeholder="https://g.page/r/…/review"
            />
            <p className="text-xs text-muted-foreground">
              Perfil de la empresa en Google → Solicitar reseñas → copiar link.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cotizaciones</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="quote_validity_days">Validez por defecto (días)</Label>
            <Input
              id="quote_validity_days"
              name="quote_validity_days"
              type="number"
              min={1}
              max={120}
              defaultValue={data.settings.quote_validity_days}
              disabled={!canEdit}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tax_rate">IVA (%)</Label>
            <Input
              id="tax_rate"
              name="tax_rate"
              type="number"
              min={0}
              max={50}
              step={0.5}
              defaultValue={data.settings.tax_rate}
              disabled={!canEdit}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="quote_terms">Condiciones al pie de la cotización</Label>
            <Textarea
              id="quote_terms"
              name="quote_terms"
              rows={3}
              defaultValue={data.settings.quote_terms ?? ""}
              disabled={!canEdit}
              placeholder="Validez, formas de pago, garantía…"
            />
          </div>
        </CardContent>
      </Card>

      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Guardar configuración
          </Button>
        </div>
      ) : (
        <p className="text-right text-xs text-muted-foreground">
          Solo el dueño puede editar la configuración.
        </p>
      )}
    </form>
  );
}
