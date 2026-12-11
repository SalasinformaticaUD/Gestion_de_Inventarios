"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasInventoryAccess, useCosmosSession } from "@/features/auth/lib/cosmosSession";

const operation = [
  ["/inventarios", "Resumen"], ["/inventarios/activos", "Inventario general"], ["/inventarios/responsables", "Responsables oficiales"], ["/inventarios/movimientos", "Movimientos internos"], ["/inventarios/traspasos-bajas", "Traspasos y bajas"], ["/inventarios/bodega", "Bodega"],
];
const followUp = [
  ["/inventarios/documentos", "LAI y hojas de vida"], ["/inventarios/importaciones", "Importaciones"], ["/inventarios/alertas", "Alertas"], ["/inventarios/auditoria", "Auditoría"], ["/inventarios/trabajos", "Trabajos y descargas"],
];

export function PersistentInventoryNav() {
  const pathname = usePathname();
  const session = useCosmosSession();
  if (!pathname.startsWith("/inventarios") || !hasInventoryAccess(session)) return null;
  const links = (items: string[][]) => items.map(([href, label]) => <Link key={href} href={href} className={pathname === href || (href === "/inventarios/activos" && pathname.startsWith("/inventarios/activos/")) ? "active" : ""}>• {label}</Link>);
  return <nav className="persistent-inventory-nav" aria-label="Módulos de Gestión de Inventarios"><p>OPERACIÓN</p>{links(operation)}<p>SEGUIMIENTO</p>{links(followUp)}</nav>;
}
