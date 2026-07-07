export type Role = "owner" | "admin" | "worker";

export const JOB_STATUSES = [
  "nuevo",
  "por_cotizar",
  "cotizado",
  "aceptado",
  "asignado",
  "en_camino",
  "en_proceso",
  "terminado",
  "cobrado",
  "cancelado",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

/** Estados que cuentan como "trabajo activo" en métricas y listados. */
export const ACTIVE_JOB_STATUSES: JobStatus[] = [
  "nuevo",
  "por_cotizar",
  "cotizado",
  "aceptado",
  "asignado",
  "en_camino",
  "en_proceso",
];

export const JOB_STATUS_META: Record<
  JobStatus,
  { label: string; className: string; dot: string }
> = {
  nuevo: {
    label: "Nuevo",
    className: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    dot: "bg-slate-400",
  },
  por_cotizar: {
    label: "Por cotizar",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    dot: "bg-amber-400",
  },
  cotizado: {
    label: "Cotizado",
    className: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    dot: "bg-sky-400",
  },
  aceptado: {
    label: "Aceptado",
    className: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    dot: "bg-blue-400",
  },
  asignado: {
    label: "Asignado",
    className: "bg-violet-500/15 text-violet-400 border-violet-500/30",
    dot: "bg-violet-400",
  },
  en_camino: {
    label: "En camino",
    className: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
    dot: "bg-cyan-400",
  },
  en_proceso: {
    label: "En proceso",
    className: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    dot: "bg-yellow-400",
  },
  terminado: {
    label: "Terminado",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  cobrado: {
    label: "Cobrado",
    className: "bg-green-500/15 text-green-400 border-green-500/30",
    dot: "bg-green-400",
  },
  cancelado: {
    label: "Cancelado",
    className: "bg-red-500/15 text-red-400 border-red-500/30",
    dot: "bg-red-400",
  },
};

export type QuoteStatus =
  | "borrador"
  | "enviada"
  | "aceptada"
  | "rechazada"
  | "vencida";

export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  { label: string; className: string }
> = {
  borrador: {
    label: "Borrador",
    className: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
  enviada: {
    label: "Enviada",
    className: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  },
  aceptada: {
    label: "Aceptada",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  rechazada: {
    label: "Rechazada",
    className: "bg-red-500/15 text-red-400 border-red-500/30",
  },
  vencida: {
    label: "Vencida",
    className: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  },
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Dueño",
  admin: "Administrador",
  worker: "Técnico",
};
