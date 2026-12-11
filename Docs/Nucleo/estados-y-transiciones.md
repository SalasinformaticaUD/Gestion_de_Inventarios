# Estados y transiciones

## 11/11/2026 — RF-079: dato pendiente durante migración

En ELEMENTO_MIGRACION la ausencia de ubicación se representa con ubicacionActualId=null, procedencia de migración y alerta UBICACION_PENDIENTE_MIGRACION. No agrega valor al enum físico: EN_UBICACION inicial no acredita aula conocida. Alta manual no acepta null ni estadoUbicacion libre. Confirmación global establece desde ese momento un período sin retroactividad, actor y justificación; solo null, sin períodos previos, VIGENTE y EN_UBICACION. Cambios posteriores requieren los recorridos propios, no volver a confirmar el pendiente. Misma confirmación es idempotente; destino distinto es conflicto. No modifica estado operativo, administrativo o responsabilidad. LAI histórico conserva regla temporal propia y resuelve alerta solo al completar ubicación actual. Contrato 27 y continuidad distinguen aceptación simulada/persistente.


## 10/11/2026 — Efectos limitados de LAI_HISTORICO

No se añade estado ni transición de negocio. El adaptador incorpora/corrobora asignación histórica bajo bloqueo, sin modificar estado administrativo, operativo, obsolescencia o responsabilidad. Completar ubicación actual nula exige EN_UBICACION y ausencia de límite/evento posterior; no resuelve tránsito ni novedad. La fecha efectiva confirmada es independiente de registro y aprobación de plantilla. Una fila LAI ausente no genera baja. RF-079 conserva pendiente su representación y recorrido de alta/alerta; este adaptador no lo sustituye. Contrato 26 detalla restricciones y aceptación pendiente.


## Administrativo

Valores: `Vigente`, `Dado de baja`.

| Origen | Destino | Módulo que puede producirla |
| --- | --- | --- |
| Vigente | Dado de baja | Bajas |

Propuesta pendiente de validar: `Dado de baja` no vuelve a `Vigente`.

## Operativo

Valores: `Funcionando`, `Funcionando con novedad`, `Dañado`, `En mantenimiento`, `No verificado`, `No reparable`.

| Origen | Destino | Módulo que puede producirla |
| --- | --- | --- |
| Cualquier estado operativo | Cualquier otro estado operativo distinto | Activos (verificación) o Mantenimiento |

## Obsolescencia

Valores: `No determinada`, `No obsoleto`, `Obsoleto funcional`, `Obsoleto tecnológico`, `Obsoleto funcional y tecnológico`.

| Origen | Destino | Módulo que puede producirla |
| --- | --- | --- |
| Cualquier estado de obsolescencia | Cualquier otro estado de obsolescencia distinto | Activos |

## Ubicación

Valores: `En ubicación`, `En tránsito`, `Con novedad de traslado`.

| Origen | Destino | Módulo que puede producirla |
| --- | --- | --- |
| En ubicación | En tránsito | Movimientos |
| En tránsito | En ubicación | Movimientos, al confirmar destino |
| En tránsito | Con novedad de traslado | Movimientos |
| Con novedad de traslado | En ubicación | Movimientos, al resolver la novedad |

## Responsabilidad

Valores: `Confirmado`, `Pendiente`, `Inconsistencia`, `Sin funcionario`.

| Origen | Destino | Módulo que puede producirla |
| --- | --- | --- |
| Cualquier estado de responsabilidad | Cualquier otro estado de responsabilidad distinto | Conciliación |
| Cualquier estado distinto de Confirmado | Confirmado | Traspasos, al aplicar un traspaso firmado |

## Reglas generales

- Un movimiento interno cambia ubicación, no responsable.
- Un traspaso formal cambia responsable, no ubicación.
- La baja nunca elimina historia.
