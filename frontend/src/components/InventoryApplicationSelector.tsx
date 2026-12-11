"use client";

import { useState } from "react";
import Link from "next/link";
import { hasInventoryAccess, useCosmosSession } from "@/features/auth/lib/cosmosSession";

export function InventoryApplicationSelector() {
  const session = useCosmosSession();
  const [open, setOpen] = useState(false);
  if (!hasInventoryAccess(session)) return null;
  return <div className="application-selector"><button type="button" aria-expanded={open} aria-controls="inventory-applications" onClick={() => setOpen((value) => !value)}>⇄ Cambiar aplicativo</button>{open && <div id="inventory-applications" role="menu"><Link href="/inventarios" role="menuitem" onClick={() => setOpen(false)}>Gestión de Inventarios <small>Actual</small></Link></div>}</div>;
}
