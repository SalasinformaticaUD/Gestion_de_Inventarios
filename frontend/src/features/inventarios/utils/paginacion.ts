import type { Paginacion } from "../types";

export function rangoPaginacion({ pagina, tamano, total }: Paginacion) {
  if (total === 0) return "Sin resultados";
  const first = (pagina - 1) * tamano + 1;
  const last = Math.min(pagina * tamano, total);
  return `Mostrando ${first}–${last} de ${total}`;
}

export function paginaSiguiente({ pagina, tamano, total }: Paginacion) {
  return pagina * tamano < total ? pagina + 1 : pagina;
}
