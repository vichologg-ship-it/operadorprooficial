import {
  ClipboardList,
  FileBarChart2,
  FileText,
  HardHat,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Trabajos", href: "/jobs", icon: ClipboardList },
  { title: "Clientes", href: "/customers", icon: Users },
  { title: "Trabajadores", href: "/workers", icon: HardHat },
  { title: "Cotizaciones", href: "/quotes", icon: FileText },
  { title: "Reportes", href: "/reports", icon: FileBarChart2 },
  { title: "Configuración", href: "/settings", icon: Settings },
];
