"use client";

import { useCallback } from "react";
import { inventariosApi } from "../api/inventariosApi";
import type { FiltrosElementos } from "../types";
import { useAsyncResource } from "./useAsyncResource";

export function useElementos(filtros: FiltrosElementos) {
  const loader = useCallback(() => inventariosApi.listar(filtros), [filtros.buscar, filtros.aula, filtros.estado, filtros.pagina, filtros.tamano]);
  return useAsyncResource(loader);
}
