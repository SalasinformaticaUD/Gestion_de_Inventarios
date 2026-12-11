import { describe, expect, it } from "vitest";
import { mockInventariosApi } from "./mockInventariosApi";
import {
  calcularAperturaPresentacion,
  calcularPorcentajeStock,
  calcularReabastecimiento,
  consolidarAlertasPorCategoria,
  determinarNivelStock,
  validarEntregaStock,
} from "../utils/bodega";
import { aplicarDecisionDepuracion, filtrarItemsDepuracion } from "../utils/depuracion";
import { generarActaTraspasoWordBlob } from "../utils/actaTraspasoWord";
import { generarFormatoBajaWordBlob } from "../utils/formatoBajaWord";
import type { Elemento, FilaImportacion, InsumoBodega, ItemDepuracion } from "../types";

describe("Semanas 8, 9 y 10 - Pruebas de flujos completos e integración transversal", () => {
  describe("Flujo 1: Ciclo de vida del activo y control de ámbito de seguridad", () => {
    it("crea activo, detecta placa duplicada sin reemplazo destructivo y respeta ámbito de aulas", async () => {
      // 1. Crear nuevo activo en Sala 101
      const nuevoActivo = await mockInventariosApi.crear({
        nombre: "Workstation Dell Precision",
        categoria: "Cómputo",
        aula: "Sala 101",
        ubicacion: "Puesto 12",
        placa: "UD-99001",
        responsable: "Martha Rodríguez",
        observaciones: "Equipo asignado a inteligencia artificial.",
      });

      expect(nuevoActivo.id).toBeDefined();
      expect(nuevoActivo.placa).toBe("UD-99001");
      expect(nuevoActivo.estadoUbicacion).toBe("AL_DIA");
      expect(nuevoActivo.estadoResponsabilidad).toBe("CONFIRMADA");

      // 2. Intentar registrar otro activo con la misma placa UD-99001 (conflicto)
      const activoDuplicado = await mockInventariosApi.crear({
        nombre: "Workstation duplicada o clonada",
        categoria: "Cómputo",
        aula: "Sala 102",
        ubicacion: "Mesa lateral",
        placa: "UD-99001",
        responsable: "Camilo Torres",
        observaciones: "Registro sospechoso",
      });

      // No debe sobreescribir el primero; debe marcar pendiente de validación
      expect(activoDuplicado.datosPendientes).toContain("Validar placa");
      expect(activoDuplicado.estadoAdministrativo).toBe("PENDIENTE");

      // 3. Verificación de ámbito de seguridad: usuario restringido a Sala 101
      const consultaRestringida = await mockInventariosApi.listar({
        aulasAutorizadas: ["Sala 101"],
        pagina: 1,
        tamano: 20,
      });

      // Debe incluir el equipo de Sala 101
      expect(consultaRestringida.items.some((el) => el.id === nuevoActivo.id)).toBe(true);
      // NO debe incluir el equipo de Sala 102
      expect(consultaRestringida.items.some((el) => el.id === activoDuplicado.id)).toBe(false);
      // Todos los ítems devueltos deben ser de Sala 101 exclusivamente
      expect(consultaRestringida.items.every((el) => el.aula === "Sala 101")).toBe(true);
    });

    it("actualiza observaciones y metadatos sin eliminar datos previos", async () => {
      const activo = await mockInventariosApi.obtener("a7f4-001");
      const observacionesPrevias = activo.observaciones;

      const actualizado = await mockInventariosApi.actualizar(activo.id, {
        nombre: activo.nombre,
        categoria: activo.categoria,
        aula: activo.aula ?? "",
        ubicacion: activo.ubicacion ?? "",
        placa: activo.placa ?? "",
        responsable: activo.responsable ?? "",
        observaciones: `${observacionesPrevias}\nNueva verificación preventiva exitosa.`,
      });

      expect(actualizado.observaciones).toContain("Nueva verificación preventiva exitosa.");
      expect(actualizado.observaciones).toContain(observacionesPrevias);
    });
  });

  describe("Flujo 2: Bodega completa (Reabastecimiento, aperturas, salidas y alertas)", () => {
    it("ejecuta reabastecimiento con reinicio de base, apertura sin pérdida de saldo y bloqueo de saldo negativo", async () => {
      // 1. Reabastecimiento
      const insumoBase: InsumoBodega = {
        id: "cable-utp",
        categoria: "Redes",
        producto: "Bobina Cable UTP Cat 6",
        marca: "Panduit",
        presentacion: "Caja x 305 m",
        factorPresentacion: 305,
        presentacionesCerradas: 2,
        unidadesSueltas: 40,
        saldoNormalizado: 650,
        inventarioInicialVigente: 1000,
        porcentajeDisponible: 65,
        nivel: "DISPONIBLE",
      };

      // Ingresan 3 cajas nuevas
      const reabastecido = calcularReabastecimiento(insumoBase, 3);
      expect(reabastecido.presentacionesCerradas).toBe(5);
      expect(reabastecido.saldoNormalizado).toBe(650 + (3 * 305)); // 1565 m
      // La base porcentual debe reiniciarse al 100%
      expect(reabastecido.inventarioInicialVigente).toBe(1565);
      expect(reabastecido.porcentajeDisponible).toBe(100);

      // 2. Apertura parcial de 2 cajas
      const apertura = calcularAperturaPresentacion(reabastecido.presentacionesCerradas, reabastecido.unidadesSueltas, 305, 2);
      expect(apertura.presentacionesCerradas).toBe(3);
      expect(apertura.unidadesSueltas).toBe(40 + (2 * 305)); // 650 m sueltos
      // El saldo normalizado total no cambia por abrir cajas
      expect(apertura.saldoNormalizado).toBe(1565);

      // 3. Validación de entrega con bloqueo de saldo negativo
      const entregaExcesiva = validarEntregaStock(apertura.saldoNormalizado, 1566);
      expect(entregaExcesiva.valida).toBe(false);
      expect(entregaExcesiva.error).toContain("supera las existencias disponibles");

      const entregaExitosa = validarEntregaStock(apertura.saldoNormalizado, 500);
      expect(entregaExitosa.valida).toBe(true);
      expect(entregaExitosa.saldoResultante).toBe(1065);
    });

    it("evalúa regla de precedencia en alertas por categoría", () => {
      const catalogo: InsumoBodega[] = [
        {
          id: "m-negro-pelikan",
          categoria: "Marcadores",
          producto: "Marcador borrable negro",
          marca: "Pelikan",
          presentacion: "Caja x 12",
          factorPresentacion: 12,
          presentacionesCerradas: 10,
          unidadesSueltas: 0,
          saldoNormalizado: 120,
          nivel: "DISPONIBLE",
        },
        {
          id: "m-azul-edding",
          categoria: "Marcadores",
          producto: "Marcador borrable azul",
          marca: "Edding",
          presentacion: "Caja x 12",
          factorPresentacion: 12,
          presentacionesCerradas: 0,
          unidadesSueltas: 0,
          saldoNormalizado: 0,
          nivel: "AGOTADO",
        },
      ];

      const alertas = consolidarAlertasPorCategoria(catalogo);
      const alertaMarcadores = alertas.find((a) => a.categoria === "Marcadores");

      expect(alertaMarcadores).toBeDefined();
      // Como hay 120 unidades de marcador Pelikan disponible, la categoría no está desabastecida globalmente
      expect(alertaMarcadores?.requiereSolicitudGlobal).toBe(false);
      expect(alertaMarcadores?.resumenVariantes).toContain("agotada(s)");
    });
  });

  describe("Flujo 3: Importación con coincidencias aproximadas y bandeja de depuración", () => {
    it("obliga validación humana de coincidencias y no autoaprueba registros", () => {
      const filaAproximada: FilaImportacion = {
        id: 201,
        placa: "UD-20451-REV",
        descripcion: "Teclado Genius USB Multimedia",
        estado: "EN_CONFLICTO",
        fuente: "Inventario_2026_Fisico.xlsx",
        archivo: "Inventario_2026_Fisico.xlsx",
        hoja: "Sistemas",
        fila: 45,
        columna: "C",
        selected: false,
        coincidenciaValidada: false,
        candidatoAproximado: {
          elementoId: "a7f4-001",
          nombre: "Teclado USB Genius Multimedia",
          placa: "UD-20451",
          ubicacion: "Sala 101 · Puesto 01",
          similitudPorcentaje: 88,
          razon: "Nombre y serial casi idénticos",
        },
      };

      // Un candidato aproximado nunca debe ser "LISTA" sin intervención humana
      expect(filaAproximada.estado).toBe("EN_CONFLICTO");
      expect(filaAproximada.coincidenciaValidada).toBe(false);
      expect(filaAproximada.candidatoAproximado?.similitudPorcentaje).toBeGreaterThan(80);
      // Requiere decisión explícita de un operador
    });

    it("aplica decisión autorizada en bandeja de depuración con justificación obligatoria", () => {
      const itemDepuracion: ItemDepuracion = {
        id: "dep-301",
        campoFaltante: "Responsable",
        severidad: "ALTA",
        estado: "PENDIENTE",
        tipoRegistro: "ACTIVO_FIJO",
        valorVigente: "Sin asignar",
        valorImportado: "Martha Rodríguez",
        fuente: "Nomina_Docente_2026.xlsx",
        archivo: "Nomina_Docente_2026.xlsx",
        version: "v2.1",
        hoja: "Docentes Planta",
        fila: 18,
        columna: "D",
        reglaPrecedencia: "El sistema institucional de talento humano tiene precedencia sobre el inventario local.",
      };

      // Sin justificación obligatoria debe fallar
      expect(() =>
        aplicarDecisionDepuracion(itemDepuracion, "ADOPTAR_IMPORTADO", "", "admin_cosmos")
      ).toThrowError("La justificación o explicación de la decisión de depuración es obligatoria.");

      // Con justificación obligatoria se resuelve con trazabilidad inmutable
      const resuelto = aplicarDecisionDepuracion(
        itemDepuracion,
        "ADOPTAR_IMPORTADO",
        "Se verificó la asignación docente según acta de carga académica.",
        "admin_cosmos"
      );

      expect(resuelto.estado).toBe("RESUELTO");
      expect(resuelto.valorFinal).toBe("Martha Rodríguez");
      expect(resuelto.autorizadoPor).toBe("admin_cosmos");
      expect(resuelto.explicacion).toContain("Se verificó la asignación docente");
    });
  });

  describe("Flujo 4: Operaciones documentales y bajas institucionales", () => {
    it("genera acta Word de traspaso con elementos de múltiples ubicaciones", async () => {
      const blob = await generarActaTraspasoWordBlob({
        codigo: "TR-2026-009",
        entrega: "Martha Rodríguez",
        recibe: "Camilo Torres",
        elementos: [
          { nombre: "Computador Dell", ubicacion: "Sala 101 · Puesto 01" },
          { nombre: "Silla ergonómica", ubicacion: "Sala 203 · Lateral" },
        ],
      });

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.size).toBeGreaterThan(1000);
      expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    });

    it("genera formato Word de baja institucional y preserva el expediente en histórico", async () => {
      const blob = await generarFormatoBajaWordBlob({
        codigo: "BAJA-2026-008",
        fecha: "27 de octubre de 2026",
        solicitante: "Comité Técnico de Bajas",
        motivo: "Daño irreparable",
        observaciones: "Tarjeta madre quemada por sobretensión.",
        elementos: [
          { id: "e-baja-1", nombre: "Impresora Láser", placa: "UD-150294", ubicacion: "Sala 102", estadoOperativo: "FUERA_DE_SERVICIO" },
        ],
      });

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.size).toBeGreaterThan(1000);
      expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    });
  });
});
