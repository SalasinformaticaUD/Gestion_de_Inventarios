import { EstadoResponsabilidad } from './estados';
import { normalizarPlaca } from './normalizar-placa';

export type FuenteCampoLai = 'ELEMENTO' | 'INVENTARIO_OFICIAL' | 'RESPONSABILIDAD_CONFIRMADA' | 'NO_DISPONIBLE';
export type CodigoAdvertenciaLai = 'PLACA_REPETIDA' | 'SIN_PLACA' | 'RESPONSABILIDAD_NO_CONFIRMADA'
  | 'DESCRIPCION_OFICIAL_NO_DISPONIBLE' | 'DESCRIPCION_OFICIAL_AMBIGUA';

export interface PeriodoUbicacionLai {
  readonly aulaId: string;
  readonly vigenteDesde: Date;
  readonly vigenteHasta: Date | null;
}

export interface ElementoParaLai {
  readonly idInterno: string;
  readonly nombreOperativo: string | null;
  readonly placa: string | null;
  readonly activoDesde: Date;
  readonly activoHasta: Date | null;
  readonly ubicaciones: ReadonlyArray<PeriodoUbicacionLai>;
  readonly estadoResponsabilidad: EstadoResponsabilidad;
  readonly profesorResponsable: string | null;
  readonly descripcionOficialConfirmada: string | null;
  readonly descripcionOficialAmbigua?: boolean;
}

export interface CampoLai {
  readonly valor: string;
  readonly fuente: FuenteCampoLai;
}

export interface FilaPrevisualizacionLai {
  readonly numero: number;
  readonly placa: CampoLai;
  readonly descripcion: CampoLai;
  readonly profesorResponsable: CampoLai;
  readonly estadoResponsabilidad: EstadoResponsabilidad;
}

export interface AdvertenciaLai {
  readonly codigo: CodigoAdvertenciaLai;
  readonly filas: ReadonlyArray<number>;
  readonly placaNormalizada: string | null;
}

export interface PrevisualizacionLai {
  readonly aulaId: string;
  readonly fechaCorte: Date;
  readonly filas: ReadonlyArray<FilaPrevisualizacionLai>;
  readonly advertencias: ReadonlyArray<AdvertenciaLai>;
}

function contieneFecha(desde: Date, hasta: Date | null, fecha: Date): boolean {
  const instante = fecha.getTime();
  return desde.getTime() <= instante && (hasta === null || instante < hasta.getTime());
}

function estaEnAula(elemento: ElementoParaLai, aulaId: string, fechaCorte: Date): boolean {
  return contieneFecha(elemento.activoDesde, elemento.activoHasta, fechaCorte)
    && elemento.ubicaciones.some((periodo) => periodo.aulaId === aulaId && contieneFecha(periodo.vigenteDesde, periodo.vigenteHasta, fechaCorte));
}

function campo(valor: string | null, fuente: FuenteCampoLai): CampoLai {
  return Object.freeze({ valor: valor ?? '', fuente: valor === null ? 'NO_DISPONIBLE' : fuente });
}

export function construirPrevisualizacionLai(
  aulaId: string,
  fechaCorte: Date,
  elementos: ReadonlyArray<ElementoParaLai>,
): PrevisualizacionLai {
  const incluidos = elementos.filter((elemento) => estaEnAula(elemento, aulaId, fechaCorte));
  const filas = incluidos.map((elemento, indice): FilaPrevisualizacionLai => {
    const descripcionOficial = elemento.estadoResponsabilidad === EstadoResponsabilidad.CONFIRMADO
      ? elemento.descripcionOficialConfirmada
      : null;
    return Object.freeze({
      numero: indice + 1,
      placa: campo(elemento.placa, 'ELEMENTO'),
      descripcion: descripcionOficial === null
        ? elemento.estadoResponsabilidad === EstadoResponsabilidad.CONFIRMADO && normalizarPlaca(elemento.placa) !== null
          ? campo(null, 'NO_DISPONIBLE') : campo(elemento.nombreOperativo, 'ELEMENTO')
        : campo(descripcionOficial, 'INVENTARIO_OFICIAL'),
      profesorResponsable: elemento.estadoResponsabilidad === EstadoResponsabilidad.CONFIRMADO
        ? campo(elemento.profesorResponsable, 'RESPONSABILIDAD_CONFIRMADA')
        : campo(null, 'NO_DISPONIBLE'),
      estadoResponsabilidad: elemento.estadoResponsabilidad,
    });
  });

  const advertencias: AdvertenciaLai[] = [];
  const filasPorPlaca = new Map<string, number[]>();
  filas.forEach((fila) => {
    const placaNormalizada = normalizarPlaca(fila.placa.valor);
    if (placaNormalizada === null) {
      advertencias.push(Object.freeze({ codigo: 'SIN_PLACA', filas: Object.freeze([fila.numero]), placaNormalizada: null }));
    } else {
      const numeros = filasPorPlaca.get(placaNormalizada) ?? [];
      numeros.push(fila.numero);
      filasPorPlaca.set(placaNormalizada, numeros);
    }
    if (fila.estadoResponsabilidad !== EstadoResponsabilidad.CONFIRMADO) {
      advertencias.push(Object.freeze({ codigo: 'RESPONSABILIDAD_NO_CONFIRMADA', filas: Object.freeze([fila.numero]), placaNormalizada }));
    }
  });
  incluidos.forEach((elemento, indice) => {
    if (normalizarPlaca(elemento.placa) !== null && elemento.estadoResponsabilidad === EstadoResponsabilidad.CONFIRMADO &&
        elemento.descripcionOficialConfirmada === null) {
      advertencias.push(Object.freeze({
        codigo: elemento.descripcionOficialAmbigua ? 'DESCRIPCION_OFICIAL_AMBIGUA' : 'DESCRIPCION_OFICIAL_NO_DISPONIBLE',
        filas: Object.freeze([indice + 1]), placaNormalizada: normalizarPlaca(elemento.placa),
      }));
    }
  });
  filasPorPlaca.forEach((numeros, placaNormalizada) => {
    if (numeros.length > 1) {
      advertencias.push(Object.freeze({ codigo: 'PLACA_REPETIDA', filas: Object.freeze([...numeros]), placaNormalizada }));
    }
  });

  return Object.freeze({
    aulaId,
    fechaCorte: new Date(fechaCorte.getTime()),
    filas: Object.freeze(filas),
    advertencias: Object.freeze(advertencias),
  });
}
