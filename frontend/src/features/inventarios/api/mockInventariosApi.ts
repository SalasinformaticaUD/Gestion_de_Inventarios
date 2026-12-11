import type { InventariosGateway } from "./contrato";
import type { CrearElemento, Elemento, FiltrosElementos, ResultadoPaginado, ResumenInventario, SolicitudOperacionBodega, VistaBodega } from "../types";
import { normalizarPlaca } from "../utils/elementos";
import {
  calcularAperturaPresentacion,
  calcularPorcentajeStock,
  calcularReabastecimiento,
  consolidarAlertasPorCategoria,
  determinarNivelStock,
  validarEntregaStock,
} from "../utils/bodega";

let elementos: Elemento[] = [
  { id: "a7f4-001", placa: "UD-20451", nombre: "Computador de escritorio Dell OptiPlex 7090", descripcionOperativa: "Equipo de prácticas de programación, puesto 01.", descripcionOficialLai: "Computador de escritorio Dell OptiPlex 7090", categoria: "Cómputo", ubicacion: "Puesto 01", aula: "Sala 101", responsable: "Martha Rodríguez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario físico 2026-3", datosPendientes: [], observaciones: "Equipo asignado para prácticas de programación.", actualizadoEn: "2026-10-26" },
  { id: "a7f4-002", placa: "UD-20452", nombre: "Monitor LED 24 pulgadas", descripcionOperativa: "Monitor principal del puesto 02 con base ajustable.", descripcionOficialLai: "Monitor LED 24 pulgadas", categoria: "Cómputo", ubicacion: "Puesto 02", aula: "Sala 101", responsable: "Martha Rodríguez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario físico 2026-3", datosPendientes: ["Fotografía"], observaciones: "", actualizadoEn: "2026-10-24" },
  { id: "a7f4-003", nombre: "Video beam Epson PowerLite", descripcionOperativa: "Proyector del gabinete principal en revisión de lámpara.", descripcionOficialLai: "Video beam Epson PowerLite", categoria: "Audiovisual", ubicacion: "Gabinete principal", aula: "Sala 203", estadoAdministrativo: "ACTIVO", estadoOperativo: "EN_MANTENIMIENTO", obsolescencia: "SIN_EVALUAR", estadoUbicacion: "PENDIENTE", estadoResponsabilidad: "SIN_FUNCIONARIO", fuente: "Carga inicial", datosPendientes: ["Placa", "Profesor responsable", "Fotografía"], observaciones: "Revisión de lámpara solicitada.", actualizadoEn: "2026-10-22" },
  { id: "a7f4-004", placa: "UD-19421", nombre: "Silla ergonómica", descripcionOperativa: "Silla asignada al puesto docente de Sala 101.", descripcionOficialLai: "Silla ergonómica", categoria: "Mobiliario", ubicacion: "Puesto docente", aula: "Sala 101", responsable: "Martha Rodríguez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario oficial", datosPendientes: [], observaciones: "", actualizadoEn: "2026-10-20" },
  { id: "a7f4-005", placa: "UD-20451", nombre: "Impresora HP LaserJet Pro", descripcionOperativa: "Impresora en zona común pendiente de validación de placa.", descripcionOficialLai: "Impresora HP LaserJet Pro", categoria: "Periféricos", ubicacion: "Zona de impresión", aula: "Sala 102", responsable: "Sin asignar", estadoAdministrativo: "PENDIENTE", estadoOperativo: "FUERA_DE_SERVICIO", obsolescencia: "SIN_EVALUAR", estadoUbicacion: "PENDIENTE", estadoResponsabilidad: "INCONSISTENTE", fuente: "Carga inicial", datosPendientes: ["Validar placa", "Ubicación exacta"], observaciones: "Placa en conflicto con otro activo.", actualizadoEn: "2026-10-18" },
  { id: "a7f4-006", placa: "UD-20510", nombre: "Switch Cisco Catalyst 2960", descripcionOperativa: "Switch de distribución de red para prácticas.", descripcionOficialLai: "Switch Cisco Catalyst 2960", categoria: "Periféricos", ubicacion: "Rack A", aula: "Sala 101", responsable: "Martha Rodríguez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario físico 2026-3", datosPendientes: [], observaciones: "Equipo de comunicaciones.", actualizadoEn: "2026-10-15" },
  { id: "a7f4-007", placa: "UD-20521", nombre: "Portátil Lenovo ThinkPad E14", descripcionOperativa: "Portátil de préstamo para laboratorio.", descripcionOficialLai: "Portátil Lenovo ThinkPad E14", categoria: "Cómputo", ubicacion: "Armario de cómputo", aula: "Sala 102", responsable: "Carlos Méndez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario oficial", datosPendientes: [], observaciones: "Préstamo docente.", actualizadoEn: "2026-10-14" },
  { id: "a7f4-008", placa: "UD-20530", nombre: "Osciloscopio digital Tektronix", descripcionOperativa: "Instrumento de medición de señales.", descripcionOficialLai: "Osciloscopio digital Tektronix", categoria: "Periféricos", ubicacion: "Mesa 03", aula: "Sala 203", responsable: "Andrés Ruiz", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario físico 2026-3", datosPendientes: [], observaciones: "Calibración vigente.", actualizadoEn: "2026-10-12" },
  { id: "a7f4-009", placa: "UD-20541", nombre: "Punto de acceso Wi-Fi 6 Aruba", descripcionOperativa: "Conectividad inalámbrica de alta densidad.", descripcionOficialLai: "Punto de acceso Wi-Fi 6 Aruba", categoria: "Periféricos", ubicacion: "Techo central", aula: "Sala 101", responsable: "Martha Rodríguez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario físico 2026-3", datosPendientes: [], observaciones: "", actualizadoEn: "2026-10-10" },
  { id: "a7f4-010", placa: "UD-20550", nombre: "Teclado y ratón inalámbrico Logitech", descripcionOperativa: "Periféricos para puesto docente.", descripcionOficialLai: "Teclado y ratón inalámbrico Logitech", categoria: "Periféricos", ubicacion: "Puesto docente", aula: "Sala 102", responsable: "Carlos Méndez", estadoAdministrativo: "ACTIVO", estadoOperativo: "OPERATIVO", obsolescencia: "VIGENTE", estadoUbicacion: "AL_DIA", estadoResponsabilidad: "CONFIRMADA", fuente: "Inventario oficial", datosPendientes: [], observaciones: "", actualizadoEn: "2026-10-08" },
];

const pause = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 120));

const insumosIniciales = [
  { id: "marcador-pelikan", categoria: "Papelería", producto: "Marcador borrable negro", marca: "Pelikan", presentacion: "Caja x 12 und.", factorPresentacion: 12, presentacionesCerradas: 18, unidadesSueltas: 7, saldoNormalizado: 223, inventarioInicialVigente: 250, porcentajeDisponible: 89, nivel: "DISPONIBLE" as const },
  { id: "marcador-edding", categoria: "Papelería", producto: "Marcador borrable azul", marca: "Edding", presentacion: "Caja x 12 und.", factorPresentacion: 12, presentacionesCerradas: 0, unidadesSueltas: 0, saldoNormalizado: 0, inventarioInicialVigente: 50, porcentajeDisponible: 0, nivel: "AGOTADO" as const },
  { id: "resma-papel", categoria: "Papelería", producto: "Resma de papel carta", marca: "Reprograf", presentacion: "Caja x 10 resmas (10 x 50 und.)", factorPresentacion: 50, presentacionesCerradas: 10, unidadesSueltas: 0, saldoNormalizado: 500, inventarioInicialVigente: 500, porcentajeDisponible: 100, nivel: "DISPONIBLE" as const },
  { id: "cable", categoria: "Redes", producto: "Cable UTP categoría 6", marca: "Panduit", presentacion: "Caja x 100 und.", factorPresentacion: 100, presentacionesCerradas: 4, unidadesSueltas: 32, saldoNormalizado: 432, inventarioInicialVigente: 500, porcentajeDisponible: 86, nivel: "DISPONIBLE" as const },
  { id: "pilas", categoria: "Mantenimiento", producto: "Pilas AA alcalinas", marca: "Duracell", presentacion: "Blíster x 4 und.", factorPresentacion: 4, presentacionesCerradas: 3, unidadesSueltas: 1, saldoNormalizado: 13, inventarioInicialVigente: 100, porcentajeDisponible: 13, nivel: "CRÍTICO" as const },
  { id: "alcohol", categoria: "Limpieza", producto: "Alcohol isopropílico", marca: "Químicos del Valle", presentacion: "Botella x 500 ml", factorPresentacion: 500, presentacionesCerradas: 1, unidadesSueltas: 80, saldoNormalizado: 580, inventarioInicialVigente: 1000, porcentajeDisponible: 58, nivel: "DISPONIBLE" as const },
];

const bodega: VistaBodega = {
  resumen: { unidadesDisponibles: 1748, alertasStock: 2, entregasMes: 186, variantesActivas: 6 },
  insumos: insumosIniciales,
  kardex: [
    { fecha: "27 oct. 2026 · 08:30", tipo: "ENTREGA", descripcion: "Marcador borrable negro · 7 unidades entregadas a Sala 101", saldoResultante: "223 und." },
    { fecha: "26 oct. 2026 · 14:15", tipo: "APERTURA", descripcion: "Se abrió 1 presentación de Pilas AA alcalinas (4 unidades a sueltas)", saldoResultante: "13 und." },
    { fecha: "25 oct. 2026 · 09:20", tipo: "REABASTECIMIENTO", descripcion: "Cable UTP categoría 6 · 2 cajas ingresadas (base reiniciada)", saldoResultante: "432 und." },
  ],
  alertasPorCategoria: consolidarAlertasPorCategoria(insumosIniciales),
};

function makeElement(input: CrearElemento, id: string): Elemento {
  const placa = normalizarPlaca(input.placa);
  const placaDuplicada = Boolean(placa && elementos.some((x) => x.id !== id && x.placa === placa));
  const datosPendientes = [
    ...(placa ? [] : ["Placa"]),
    ...(input.responsable?.trim() ? [] : ["Profesor responsable"]),
    ...(placaDuplicada ? ["Validar placa"] : []),
  ];
  return {
    id,
    nombre: input.nombre,
    descripcionOperativa: input.observaciones || `${input.nombre} en ${input.ubicacion ?? "ubicación registrada"}`,
    descripcionOficialLai: input.nombre,
    categoria: input.categoria,
    ubicacion: input.ubicacion,
    aula: input.aula,
    placa,
    responsable: input.responsable || "Sin asignar",
    observaciones: input.observaciones || "",
    estadoAdministrativo: placaDuplicada ? "PENDIENTE" : "ACTIVO",
    estadoOperativo: "OPERATIVO",
    obsolescencia: "SIN_EVALUAR",
    estadoUbicacion: input.ubicacion ? "AL_DIA" : "PENDIENTE",
    estadoResponsabilidad: !input.responsable || input.responsable === "Sin asignar" ? "SIN_FUNCIONARIO" : placaDuplicada ? "INCONSISTENTE" : "CONFIRMADA",
    fuente: "Registro manual",
    datosPendientes,
    actualizadoEn: new Date().toISOString().slice(0, 10),
  };
}

export const mockInventariosApi: InventariosGateway = {
  estadoIntegracion: () => pause({ origen: "mock", disponible: true, mensaje: "Datos simulados activos; no se realizó una solicitud al backend." }),
  resumen: () => pause({ activos: 2486, datosPendientes: 37, conflictosPlaca: 8, traspasosPendientes: 4, transito: 12, novedades: 5, fotosFaltantes: 21, stockBajo: 6 } satisfies ResumenInventario),
  listar: async (f: FiltrosElementos) => {
    const q = f.buscar?.toLowerCase().trim();
    let matches = elementos.filter((x) => (!q || [x.nombre, x.placa, x.aula, x.ubicacion, x.responsable].join(" ").toLowerCase().includes(q)) && (!f.aula || x.aula === f.aula) && (!f.estado || x.estadoAdministrativo === f.estado));
    if (f.aulasAutorizadas && f.aulasAutorizadas.length > 0) {
      matches = matches.filter((x) => x.aula && f.aulasAutorizadas!.includes(x.aula));
    }
    const pagina = f.pagina ?? 1;
    const tamano = f.tamano ?? 10;
    return pause({ items: matches.slice((pagina - 1) * tamano, pagina * tamano), total: matches.length, pagina, tamano } satisfies ResultadoPaginado<Elemento>);
  },
  obtener: async (id) => pause(elementos.find((x) => x.id === id) ?? elementos[0]),
  crear: async (input) => { const item = makeElement(input, `nuevo-${Date.now()}`); elementos = [item, ...elementos]; return pause(item); },
  actualizar: async (id, input) => {
    const anterior = elementos.find((x) => x.id === id);
    const base = makeElement(input, id);
    const datosPendientes = Array.from(new Set([...(anterior?.datosPendientes ?? []), ...(base.datosPendientes.includes("Validar placa") ? ["Validar placa"] : [])]));
    const item = { ...anterior, ...base, datosPendientes } as Elemento;
    elementos = elementos.map((x) => x.id === id ? item : x);
    return pause(item);
  },
  consultarBodega: () => {
    bodega.alertasPorCategoria = consolidarAlertasPorCategoria(bodega.insumos);
    return pause(bodega);
  },
  solicitarOperacionBodega: async (solicitud: SolicitudOperacionBodega) => {
    const item = bodega.insumos.find((x) => x.id === solicitud.insumoId);
    if (!item) {
      return pause({ aceptada: false, mensaje: "Insumo no encontrado en bodega." });
    }

    if (solicitud.tipo === "entrega") {
      const cantidad = solicitud.cantidad ?? 1;
      const validacion = validarEntregaStock(item.saldoNormalizado, cantidad);
      if (!validacion.valida) {
        return pause({ aceptada: false, mensaje: validacion.error ?? "Cantidad no autorizada." });
      }

      // Descontar saldo
      const factor = item.factorPresentacion ?? 1;
      let sueltas = item.unidadesSueltas;
      let cerradas = item.presentacionesCerradas;

      if (sueltas >= cantidad) {
        sueltas -= cantidad;
      } else {
        const restante = cantidad - sueltas;
        const cajasANecesitar = Math.ceil(restante / factor);
        if (cajasANecesitar > cerradas) {
          return pause({ aceptada: false, mensaje: "Saldo insuficiente en presentaciones cerradas." });
        }
        cerradas -= cajasANecesitar;
        sueltas = (sueltas + (cajasANecesitar * factor)) - cantidad;
      }

      const nuevoSaldo = (cerradas * factor) + sueltas;
      const baseInicial = item.inventarioInicialVigente ?? nuevoSaldo;
      const porcentaje = calcularPorcentajeStock(nuevoSaldo, baseInicial);
      const nivel = determinarNivelStock(porcentaje, nuevoSaldo);

      item.presentacionesCerradas = cerradas;
      item.unidadesSueltas = sueltas;
      item.saldoNormalizado = nuevoSaldo;
      item.porcentajeDisponible = porcentaje;
      item.nivel = nivel;

      const receptor = solicitud.receptorNombre ? ` Receptor: ${solicitud.receptorNombre} (${solicitud.receptorTipo === "EXTERNO" ? "Externo" : "Cosmos"})` : "";
      const novedad = solicitud.conNovedad ? ` · [CON NOVEDAD: ${solicitud.observacionNovedad ?? "Sin detalle"}]` : "";

      bodega.kardex.unshift({
        fecha: new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
        tipo: "ENTREGA",
        descripcion: `${item.producto} · ${cantidad} unidades entregadas.${receptor}${novedad}`,
        saldoResultante: `${nuevoSaldo} und.`,
      });

      bodega.resumen.unidadesDisponibles = bodega.insumos.reduce((acc, i) => acc + i.saldoNormalizado, 0);
      bodega.resumen.entregasMes += 1;
      bodega.alertasPorCategoria = consolidarAlertasPorCategoria(bodega.insumos);

      return pause({
        aceptada: true,
        mensaje: `Entrega de ${cantidad} unidades de ${item.producto} registrada exitosamente. Saldo restante: ${nuevoSaldo} unidades (${porcentaje}% disponible).`,
        nuevoSaldoNormalizado: nuevoSaldo,
      });
    }

    if (solicitud.tipo === "apertura") {
      const cantidad = solicitud.cantidad ?? 1;
      const factor = item.factorPresentacion ?? 1;
      try {
        const resultado = calcularAperturaPresentacion(item.presentacionesCerradas, item.unidadesSueltas, factor, cantidad);
        item.presentacionesCerradas = resultado.presentacionesCerradas;
        item.unidadesSueltas = resultado.unidadesSueltas;
        item.saldoNormalizado = resultado.saldoNormalizado;

        bodega.kardex.unshift({
          fecha: new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
          tipo: "APERTURA",
          descripcion: `Se abrió ${cantidad} presentación(es) de ${item.producto} (+${cantidad * factor} unidades sueltas)`,
          saldoResultante: `${resultado.saldoNormalizado} und.`,
        });

        return pause({
          aceptada: true,
          mensaje: `Apertura registrada: se convirtieron ${cantidad} presentación(es) a ${cantidad * factor} unidades sueltas. Saldo total: ${item.saldoNormalizado} und.`,
          nuevoSaldoNormalizado: item.saldoNormalizado,
        });
      } catch (err) {
        return pause({ aceptada: false, mensaje: (err as Error).message });
      }
    }

    if (solicitud.tipo === "ingreso") {
      const cantidadCerradas = solicitud.cantidad ?? 1;
      const reabastecido = calcularReabastecimiento(item, cantidadCerradas, 0);
      item.presentacionesCerradas = reabastecido.presentacionesCerradas;
      item.unidadesSueltas = reabastecido.unidadesSueltas;
      item.saldoNormalizado = reabastecido.saldoNormalizado;
      item.inventarioInicialVigente = reabastecido.inventarioInicialVigente;
      item.porcentajeDisponible = reabastecido.porcentajeDisponible;
      item.nivel = reabastecido.nivel;

      bodega.kardex.unshift({
        fecha: new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
        tipo: "REABASTECIMIENTO",
        descripcion: `${item.producto} · ${cantidadCerradas} presentación(es) ingresada(s). Base inicial reiniciada a ${reabastecido.inventarioInicialVigente} und.`,
        saldoResultante: `${reabastecido.saldoNormalizado} und.`,
      });

      bodega.resumen.unidadesDisponibles = bodega.insumos.reduce((acc, i) => acc + i.saldoNormalizado, 0);
      bodega.alertasPorCategoria = consolidarAlertasPorCategoria(bodega.insumos);

      return pause({
        aceptada: true,
        mensaje: `Reabastecimiento completado. Nuevo saldo: ${reabastecido.saldoNormalizado} unidades. Nueva base de inventario inicial: ${reabastecido.inventarioInicialVigente} unidades.`,
        nuevoSaldoNormalizado: reabastecido.saldoNormalizado,
        nuevoInventarioInicial: reabastecido.inventarioInicialVigente,
      });
    }

    if (solicitud.tipo === "ajuste") {
      if (!solicitud.motivoAjuste?.trim()) {
        return pause({ aceptada: false, mensaje: "El motivo del ajuste es estrictamente obligatorio para registrar diferencias." });
      }
      const nuevoTotal = solicitud.saldoNuevo ?? item.saldoNormalizado;
      const saldoAnterior = item.saldoNormalizado;
      const factor = item.factorPresentacion ?? 1;

      item.presentacionesCerradas = Math.floor(nuevoTotal / factor);
      item.unidadesSueltas = nuevoTotal % factor;
      item.saldoNormalizado = nuevoTotal;
      const baseInicial = item.inventarioInicialVigente ?? nuevoTotal;
      item.porcentajeDisponible = calcularPorcentajeStock(nuevoTotal, baseInicial);
      item.nivel = determinarNivelStock(item.porcentajeDisponible, nuevoTotal);

      bodega.kardex.unshift({
        fecha: new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
        tipo: "AJUSTE",
        descripcion: `Ajuste en ${item.producto}: saldo anterior ${saldoAnterior} und. ➔ nuevo saldo ${nuevoTotal} und. Motivo: ${solicitud.motivoAjuste.trim()}`,
        saldoResultante: `${nuevoTotal} und.`,
      });

      bodega.resumen.unidadesDisponibles = bodega.insumos.reduce((acc, i) => acc + i.saldoNormalizado, 0);
      bodega.alertasPorCategoria = consolidarAlertasPorCategoria(bodega.insumos);

      return pause({
        aceptada: true,
        mensaje: `Ajuste aplicado exitosamente. Saldo anterior: ${saldoAnterior} und. Nuevo saldo: ${nuevoTotal} und.`,
        nuevoSaldoNormalizado: nuevoTotal,
      });
    }

    return pause({ aceptada: true, mensaje: "Operación de bodega procesada en modo simulado." });
  },
  cargarArchivo: async (input) => pause({ id: `job-${Date.now()}`, tipo: input.tipo === "IMPORTACION" ? "IMPORTACION" : "DOCUMENTO", estado: "PENDIENTE", mensaje: `${input.archivo.name} quedó en cola para validación.`, creadoEn: new Date().toISOString() }),
  adjuntarEvidencia: async () => pause(undefined),
  consultarTrabajo: async (id) => pause({ id, tipo: "IMPORTACION", estado: "COMPLETADO", mensaje: "Trabajo finalizado en modo simulado.", creadoEn: new Date().toISOString(), resultadoId: `result-${id}` }),
  descargarResultado: async (id) => pause({ nombre: `resultado-${id}.txt`, mimeType: "text/plain", contenido: new Blob(["Resultado simulado de Inventarios"]) }),
  listarAlertas: () => pause([{ id: "alerta-placa", evento: "PLACA_EN_CONFLICTO", titulo: "Placa presente en más de un inventario", mensaje: "UD-20451 aparece en dos fuentes oficiales.", ambito: "AULA", accionesDisponibles: ["IR_A_DEPURACION", "VER_DETALLE"], creadaEn: "2026-10-27T08:00:00Z" }]),
  ejecutarAccionAlerta: async (_id, accion) => pause({ aceptada: true, mensaje: "Acción autorizada en modo simulado.", destino: accion }),
  listarNotificaciones: () => pause([{ id: "notificacion-1", evento: "TRASPASO_PENDIENTE", titulo: "Traspaso pendiente de firma", mensaje: "TR-2026-007 espera documento firmado.", leida: false, creadaEn: "2026-10-27T08:00:00Z" }]),
  marcarNotificacionLeida: async (id) => pause({ id, evento: "TRASPASO_PENDIENTE", titulo: "Traspaso pendiente de firma", mensaje: "TR-2026-007 espera documento firmado.", leida: true, creadaEn: "2026-10-27T08:00:00Z" }),
};
