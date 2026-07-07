import { z } from "zod";
import { JOB_STATUSES } from "@/types";

/** Convierte "" en null para columnas opcionales. */
export function emptyToNull<T extends Record<string, unknown>>(obj: T): T {
  const out = { ...obj };
  for (const key of Object.keys(out)) {
    if (out[key] === "") (out as Record<string, unknown>)[key] = null;
  }
  return out;
}

export const customerSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(120),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Correo inválido")
    .max(120)
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  comuna: z.string().trim().max(60).optional().or(z.literal("")),
  customer_type: z.enum(["persona", "empresa", "edificio"]),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});
export type CustomerInput = z.infer<typeof customerSchema>;

export const workerSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(120),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  specialty: z.string().trim().max(60).optional().or(z.literal("")),
  is_active: z.boolean(),
});
export type WorkerInput = z.infer<typeof workerSchema>;

export const jobSchema = z.object({
  customer_id: z.string().uuid("Selecciona un cliente"),
  title: z.string().trim().min(3, "El título es muy corto").max(160),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  service_id: z.string().uuid().optional().or(z.literal("")),
  worker_id: z.string().uuid().optional().or(z.literal("")),
  priority: z.enum(["baja", "normal", "alta", "urgente"]),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  comuna: z.string().trim().max(60).optional().or(z.literal("")),
  scheduled_at: z.string().optional().or(z.literal("")),
  amount: z
    .union([z.coerce.number().int().nonnegative().max(999_999_999), z.literal("")])
    .optional(),
});
export type JobInput = z.infer<typeof jobSchema>;

export const jobStatusSchema = z.enum(JOB_STATUSES);

export const noteSchema = z.object({
  body: z.string().trim().min(1, "La nota está vacía").max(2000),
});

export const quoteItemSchema = z.object({
  description: z.string().trim().min(2, "Describe el ítem").max(300),
  quantity: z.coerce.number().positive("Cantidad inválida").max(100_000),
  unit_price: z.coerce
    .number()
    .int("El precio debe ser entero (CLP)")
    .nonnegative()
    .max(999_999_999),
});

export const quoteSchema = z.object({
  customer_id: z.string().uuid("Selecciona un cliente"),
  job_id: z.string().uuid().optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  valid_days: z.coerce.number().int().min(1).max(120),
  items: z.array(quoteItemSchema).min(1, "Agrega al menos un ítem"),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const quoteStatusSchema = z.enum([
  "borrador",
  "enviada",
  "aceptada",
  "rechazada",
  "vencida",
]);

export const PRIORITY_META: Record<
  "baja" | "normal" | "alta" | "urgente",
  { label: string; className: string }
> = {
  baja: { label: "Baja", className: "text-muted-foreground" },
  normal: { label: "Normal", className: "text-foreground" },
  alta: { label: "Alta", className: "text-amber-400" },
  urgente: { label: "Urgente", className: "text-red-400" },
};
