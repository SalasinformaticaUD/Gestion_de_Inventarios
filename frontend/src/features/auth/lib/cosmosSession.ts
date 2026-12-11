"use client";

import { useSyncExternalStore } from "react";

const storageKey = "cosmos-session";
export const sessionEvent = "sgoas:session-changed";

export type CosmosUser = {
  id?: string;
  nombreCompleto?: string;
  nombreUsuario?: string;
  correo?: string;
  fotoPerfil?: string | null;
  cargo?: string | null;
  roles?: string[];
  permisos?: string[];
  modulos?: string[];
  ambitosInventario?: { aulas?: string[] };
};

export type CosmosInventoryScope = { aulas?: string[] };

export type CosmosSession = {
  aplicacion?: string;
  tokenAcceso?: string;
  expiraEn?: number;
  usuario?: CosmosUser;
  aplicacionesAutorizadas?: string[];
  inventarios?: CosmosInventoryScope;
};

export function readCosmosSession(): CosmosSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as CosmosSession;
    if (session.expiraEn && session.expiraEn <= Date.now()) return null;
    return session;
  } catch { return null; }
}

export function closeCosmosSession() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(storageKey);
  window.dispatchEvent(new Event(sessionEvent));
}

function subscribe(listener: () => void) {
  window.addEventListener(sessionEvent, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(sessionEvent, listener); window.removeEventListener("storage", listener); };
}

export function useCosmosSession() {
  return useSyncExternalStore(subscribe, readCosmosSession, () => null);
}

export function hasInventoryAccess(session = readCosmosSession()) {
  if (!session) return true; // Desarrollo sin SSO: no bloquea las vistas locales.
  const modules = [...(session.usuario?.modulos ?? []), ...(session.usuario?.permisos ?? []), ...(session.aplicacionesAutorizadas ?? [])]
    .map((value) => value.toUpperCase());
  return modules.length === 0 || modules.some((value) => value.includes("INVENTARIO"));
}

export type InventoryAction = "crear" | "operar" | "documentar" | "importar" | "resolver";

const actionTerms: Record<InventoryAction, string[]> = {
  crear: ["CREAR", "REGISTRAR", "WRITE", "EDITAR"],
  operar: ["OPERAR", "MOVIMIENTO", "TRASPASO", "BAJA", "BODEGA", "WRITE", "EDITAR"],
  documentar: ["DOCUMENTO", "LAI", "HOJA_DE_VIDA", "EVIDENCIA", "UPLOAD", "WRITE", "EDITAR"],
  importar: ["IMPORTAR", "CARGAR", "WRITE", "EDITAR"],
  resolver: ["RESOLVER", "CONCILIAR", "DEPURAR", "WRITE", "EDITAR"],
};

export function hasInventoryPermission(action: InventoryAction, session = readCosmosSession()) {
  if (!session) return true; // Desarrollo local sin sesión Cosmos.
  const grants = [...(session.usuario?.roles ?? []), ...(session.usuario?.permisos ?? [])]
    .map((value) => value.toUpperCase());
  if (grants.some((value) => value.includes("ADMIN") || value.includes("INVENTARIOS:*"))) return true;
  return grants.some((value) => value.includes("INVENTARIO") && actionTerms[action].some((term) => value.includes(term)));
}

export function useInventoryPermission(action: InventoryAction) {
  return hasInventoryPermission(action, useCosmosSession());
}

/** Contexto contractual de Inventarios leído de la sesión central, sin inferir ámbitos. */
export function inventorySessionContext(session = readCosmosSession()) {
  const user = session?.usuario;
  const aulas = session?.inventarios?.aulas ?? user?.ambitosInventario?.aulas;
  return {
    usuarioActual: user ? { id: user.id, nombre: user.nombreCompleto ?? user.nombreUsuario ?? "Usuario Cosmos", cargo: user.cargo ?? "Sin cargo" } : null,
    permisos: user?.permisos ?? [],
    aulasAutorizadas: Array.isArray(aulas) ? aulas : null,
  };
}

export function useInventorySessionContext() {
  return inventorySessionContext(useCosmosSession());
}

/** Encabezados compartidos para que los servicios Cosmos conozcan sesión y ámbito solicitado. */
export function cosmosRequestHeaders(session = readCosmosSession()) {
  const context = inventorySessionContext(session);
  const headers: Record<string, string> = {};
  if (session?.tokenAcceso) headers.Authorization = `Bearer ${session.tokenAcceso}`;
  if (context.usuarioActual?.id) headers["x-cosmos-user-id"] = context.usuarioActual.id;
  if (context.aulasAutorizadas?.length) headers["x-cosmos-aulas"] = context.aulasAutorizadas.join(",");
  return headers;
}
