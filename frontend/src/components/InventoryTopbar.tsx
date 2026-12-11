"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CosmosProfile } from "@/components/CosmosProfile";

type InventoryTopbarProps = { onToggleNavigation: () => void };

/** Encabezado común de todas las vistas operativas de Inventarios. */
export function InventoryTopbar({ onToggleNavigation }: InventoryTopbarProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const date = now ? new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now) : "Cargando fecha…";
  const time = now ? new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now) : "--:--:--";

  return (
    <header className="topbar">
      <button className="menu" type="button" onClick={onToggleNavigation} aria-label="Alternar navegación">☰</button>
      <b className="period">2026-3</b>
      <div className="date">{date}<br /><strong>{time}</strong></div>
      <span className="spacer" />
      <Link href="/inventarios/alertas" className="bell" aria-label="Abrir alertas">🔔</Link>
      <CosmosProfile />
    </header>
  );
}
