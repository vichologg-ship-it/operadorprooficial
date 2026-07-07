import { z } from "zod";

/** Salida estructurada del reporte técnico. */
export const aiReportSchema = z.object({
  resumen_tecnico: z.string(),
  acciones: z.array(z.string()),
  materiales: z.array(
    z.object({
      nombre: z.string(),
      cantidad: z.string(),
      unidad: z.string(),
    })
  ),
  problemas: z.array(z.string()),
  recomendaciones: z.array(z.string()),
  texto_reporte_final: z.string(),
  datos_faltantes: z.array(z.string()),
});
export type AiReport = z.infer<typeof aiReportSchema>;

/** Salida de mensajes cortos (WhatsApp / reseña). */
export const aiMessageSchema = z.object({
  mensaje: z.string(),
});

export const WHATSAPP_KINDS = [
  "confirmacion",
  "en_camino",
  "cierre",
  "cobro",
] as const;
export type WhatsAppKind = (typeof WHATSAPP_KINDS)[number];

export const WHATSAPP_KIND_LABELS: Record<WhatsAppKind, string> = {
  confirmacion: "Confirmar visita",
  en_camino: "Vamos en camino",
  cierre: "Cierre del trabajo",
  cobro: "Recordatorio de cobro",
};
