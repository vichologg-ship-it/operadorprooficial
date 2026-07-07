import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireManager } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";

export const metadata: Metadata = { title: "Clientes" };

const TYPE_LABELS: Record<string, string> = {
  persona: "Persona",
  empresa: "Empresa",
  edificio: "Edificio",
};

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  comuna: string | null;
  customer_type: string;
  jobs: { count: number }[];
};

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireManager();
  const { q } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("customers")
    .select("id, name, phone, comuna, customer_type, jobs(count)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (q) query = query.ilike("name", `%${q}%`);

  const { data } = await query;
  const customers = (data ?? []) as unknown as CustomerRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {customers.length} cliente{customers.length !== 1 ? "s" : ""}
            {q ? ` para "${q}"` : ""}
          </p>
        </div>
        <CustomerFormDialog
          trigger={
            <Button>
              <Plus className="size-4" />
              Nuevo cliente
            </Button>
          }
        />
      </div>

      <form className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por nombre…"
          className="pl-9"
        />
      </form>

      <Card>
        <CardContent className="p-0">
          {customers.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <Users className="size-9 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {q
                  ? "Sin resultados para esa búsqueda."
                  : "Aún no hay clientes. Crea el primero."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Teléfono
                  </TableHead>
                  <TableHead className="hidden md:table-cell">Comuna</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Trabajos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {c.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {c.phone ?? "—"}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {c.comuna ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-normal">
                        {TYPE_LABELS[c.customer_type] ?? c.customer_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {c.jobs?.[0]?.count ?? 0}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
