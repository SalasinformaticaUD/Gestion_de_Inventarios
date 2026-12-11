"use client";

import { useInventorySessionContext } from "@/features/auth/lib/cosmosSession";

export function CosmosProfile() {
  const { usuarioActual } = useInventorySessionContext();
  const name = usuarioActual?.nombre ?? "Administrador";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AD";
  return <div className="profile"><i>{initials}</i><span><strong>{name}</strong><small>{usuarioActual?.cargo ?? "Administración"}</small></span></div>;
}
