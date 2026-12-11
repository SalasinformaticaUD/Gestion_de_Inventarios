/** Estados que representan la vigencia administrativa de un elemento. */
export enum EstadoAdministrativo {
  VIGENTE = 'VIGENTE',
  DADO_DE_BAJA = 'DADO_DE_BAJA',
}

/** Estados que representan la condición operativa de un elemento. */
export enum EstadoOperativo {
  FUNCIONANDO = 'FUNCIONANDO',
  FUNCIONANDO_CON_NOVEDAD = 'FUNCIONANDO_CON_NOVEDAD',
  DANADO = 'DANADO',
  EN_MANTENIMIENTO = 'EN_MANTENIMIENTO',
  NO_VERIFICADO = 'NO_VERIFICADO',
  NO_REPARABLE = 'NO_REPARABLE',
}

/** Estados que representan el nivel de obsolescencia de un elemento. */
export enum EstadoObsolescencia {
  NO_DETERMINADA = 'NO_DETERMINADA',
  NO_OBSOLETO = 'NO_OBSOLETO',
  OBSOLETO_FUNCIONAL = 'OBSOLETO_FUNCIONAL',
  OBSOLETO_TECNOLOGICO = 'OBSOLETO_TECNOLOGICO',
  OBSOLETO_FUNCIONAL_Y_TECNOLOGICO = 'OBSOLETO_FUNCIONAL_Y_TECNOLOGICO',
}

/** Estados que representan la situación de ubicación física de un elemento. */
export enum EstadoUbicacion {
  EN_UBICACION = 'EN_UBICACION',
  EN_TRANSITO = 'EN_TRANSITO',
  CON_NOVEDAD_DE_TRASLADO = 'CON_NOVEDAD_DE_TRASLADO',
}

/** Estados que representan el nivel de certeza de la responsabilidad. */
export enum EstadoResponsabilidad {
  CONFIRMADO = 'CONFIRMADO',
  PENDIENTE = 'PENDIENTE',
  INCONSISTENCIA = 'INCONSISTENCIA',
  SIN_FUNCIONARIO = 'SIN_FUNCIONARIO',
}
