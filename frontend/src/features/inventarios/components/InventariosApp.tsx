"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { inventariosApi } from "../api/inventariosApi";
import type { ResumenInventario } from "../types";
import { InventoryTopbar } from "@/components/InventoryTopbar";
import { InventarioListadoReal, ActivoDetalleRealPanel, ActivoFormularioReal } from "./InventarioReal";
import { UbicacionesReales } from "./UbicacionesReales";

type View = "dashboard" | "list" | "detail" | "form" | "locations";
const nav = [{ href: "/inventarios", label: "Resumen" }, { href: "/inventarios/activos", label: "Inventario general" }, { href: "/inventarios/ubicaciones", label: "Ubicaciones" }, { href: "/inventarios/responsables", label: "Responsables oficiales" }, { href: "/inventarios/movimientos", label: "Movimientos internos" }, { href: "/inventarios/traspasos-bajas", label: "Traspasos y bajas" }, { href: "/inventarios/bodega", label: "Bodega" }, { href: "/inventarios/documentos", label: "LAI y hojas de vida" }, { href: "/inventarios/importaciones", label: "Importaciones" }, { href: "/inventarios/alertas", label: "Alertas" }, { href: "/inventarios/auditoria", label: "Auditoría" }, { href: "/inventarios/trabajos", label: "Trabajos y descargas" }];
export function InventariosApp({ view }: { view: View }) {
  const [collapsed, setCollapsed] = useState(false);
  return <div className={`shell ${collapsed ? "collapsed" : ""}`}><a className="skip-link" href="#contenido-principal">Saltar al contenido principal</a>
    <aside className="sidebar"><Link className="brand" href="/inventarios"><span>COSMOS</span><small>GESTIÓN DE INVENTARIOS</small></Link><nav><p>OPERACIÓN</p>{nav.slice(0, 6).map((item) => <Link className={active(item.href, view) ? "active" : ""} href={item.href} key={item.label}>• {item.label}</Link>)}<p>SEGUIMIENTO</p>{nav.slice(6).map((item) => <Link href={item.href} key={item.label}>• {item.label}</Link>)}</nav><footer><button>⇄ Cambiar aplicativo</button><button>↪ Salir</button></footer></aside>
    <section className="workspace"><InventoryTopbar onToggleNavigation={() => setCollapsed(!collapsed)} />
      <main id="contenido-principal">{view === "dashboard" && <Dashboard />}{view === "list" && <InventarioListadoReal />}{view === "detail" && <ActivoDetalleRealPanel />}{view === "form" && <ActivoFormularioReal />}{view === "locations" && <UbicacionesReales />}</main>
    </section>
  </div>;
}
function active(href: string, view: View) { return (href === "/inventarios/ubicaciones" && view === "locations") || (href === "/inventarios" && view === "dashboard") || (href === "/inventarios/activos" && ["list", "detail", "form"].includes(view)); }
function Dashboard() {
  const [summary, setSummary] = useState<ResumenInventario>();
  useEffect(() => {
    inventariosApi.resumen().then(setSummary);
  }, []);

  const cards = summary
    ? [
        [summary.activos, "Elementos activos", "37 requieren revisión", "green", "/inventarios/activos"],
        [summary.conflictosPlaca, "Conflictos de placa", "Acción requerida", "amber", "/inventarios/responsables"],
        [summary.transito, "Movimientos en tránsito", "5 por confirmar", "blue", "/inventarios/movimientos"],
        [summary.stockBajo, "Alertas de bodega", "2 categorías agotadas", "violet", "/inventarios/bodega"],
      ]
    : [];

  return (
    <>
      <div className="heading">
        <div>
          <h1>Inventarios</h1>
          <p>Control integral de activos, documentos, movimientos y bodega.</p>
        </div>
        <Link className="primary" href="/inventarios/nuevo?volver=%2Finventarios">+ Registrar elemento</Link>
      </div>

      <section className="metrics">
        {cards.map(([value, label, detail, color, href]) => (
          <Link
            className={`metric ${color}`}
            href={String(href)}
            key={String(label)}
            style={{ textDecoration: "none", color: "inherit", display: "block" }}
          >
            <strong>{value}</strong>
            <span>{label}</span>
            <small>{detail}</small>
          </Link>
        ))}
      </section>

      <section className="grid">
        <article className="card wide">
          <h2>Pendientes que requieren atención</h2>
          <p className="muted">Priorizados por impacto operativo</p>
          <Pending
            color="amber"
            text="Placas presentes en más de un inventario"
            value={summary?.conflictosPlaca ?? 0}
            action="Revisar conflictos"
            href="/inventarios/responsables"
          />
          <Pending
            color="red"
            text="Elementos con información de ubicación pendiente"
            value={summary?.datosPendientes ?? 0}
            action="Completar datos"
            href="/inventarios/activos"
          />
          <Pending
            color="blue"
            text="Movimientos internos en tránsito"
            value={summary?.transito ?? 0}
            action="Ver movimientos"
            href="/inventarios/movimientos"
          />
        </article>

        <article className="card">
          <h2>Estado de la información</h2>
          <dl>
            <div>
              <dt>Fotografías faltantes</dt>
              <dd>
                <Link href="/inventarios/documentos" className="text-link" title="Ver fotografía por grupo de similares">
                  {summary?.fotosFaltantes ?? "—"}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Novedades registradas</dt>
              <dd>
                <Link href="/inventarios/movimientos" className="text-link" title="Ver bandeja de resolución de novedades">
                  {summary?.novedades ?? "—"}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Traspasos pendientes</dt>
              <dd>
                <Link href="/inventarios/traspasos-bajas" className="text-link" title="Ver traspasos pendientes de legalización">
                  {summary?.traspasosPendientes ?? "—"}
                </Link>
              </dd>
            </div>
          </dl>
          <Link href="/inventarios/activos" className="text-link">Consultar inventario general →</Link>
        </article>
      </section>
    </>
  );
}

function Pending({
  color,
  text,
  value,
  action,
  href,
}: {
  color: string;
  text: string;
  value: number;
  action: string;
  href: string;
}) {
  return (
    <div className="pending">
      <span className={`dot ${color}`} />
      <span>{text}</span>
      <b>{value}</b>
      <Link href={href} className="text-link" aria-label={`${action}: ${text}`}>
        {action} →
      </Link>
    </div>
  );
}
