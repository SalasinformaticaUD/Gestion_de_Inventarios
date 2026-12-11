# Contrato de lectura de ubicaciones del Núcleo

El Núcleo de activos expone `ActivosApi.ubicacionVigente(id, tx?)` para los módulos que necesiten validar una ubicación sin consultar las tablas `Ubicacion` directamente.

## Entrada y salida

- Entrada: identificador de ubicación y, opcionalmente, la transacción activa.
- Salida cuando la ubicación existe y sigue vigente:

```ts
{ id: string; nombre: string }
```

- Salida cuando no existe o ya no está vigente: `null`.

La implementación filtra siempre por `vigenteHasta: null`. El contrato no expone entidades Prisma, campos administrativos ni permite modificar ubicaciones.

## Uso en Movimientos internos

Movimientos internos usa este contrato para validar el aula de destino al crear un traslado y la ubicación final al resolver una novedad. Ambas consultas se realizan con la misma transacción funcional, por lo que el módulo paralelo ya no accede directamente a la tabla de ubicaciones del Núcleo.


## Complemento HTTP — Política aprobada de edición (10/11/2026)

Este complemento regula PATCH /api/v1/ubicaciones/:id; no amplía ActivosApi.ubicacionVigente ni cambia sus consumidores.

- Cuerpo existente: nombre y/o tipo (AULA, LABORATORIO, BODEGA, OTRO).
- Identidad: actor JWT; autorización de administrador global. No se acepta actor libre como identidad.
- Sin uso: permite corregir tipo y nombre.
- Con uso: permite nombre y enviar el mismo tipo actual; prohíbe un tipo distinto.
- Rechazo íntegro: si tipo distinto está prohibido, tampoco guarda nombre ni audita una edición exitosa.
- Error público: HTTP 409, code UBICACION_TIPO_CON_REFERENCIAS, message «La ubicación tiene referencias de negocio y debe conservar su tipo. Puede cambiar únicamente el nombre.», details y correlationId del filtro común.

Uso significa existencia de al menos una referencia, sin filtrar vigencia o estado: elementos con ubicacionActualId; asignaciones de ubicación actuales o históricas; verificaciones con ubicación observada; movimientos como origen, destino o ubicación final (pendientes o terminados). También solicitudes documentales por aula de LAI/lote/genérico y capturas persistentes con ámbito/filtro de aula o instantánea LAI. Los eventos de catálogo en auditoría no cuentan como uso. No se recorren ni reinterpretan textos libres como referencias. No se borran referencias para permitir reclasificar.

El acuerdo está aprobado por el responsable; concreta la conservación histórica relacionada con RF-010 y 13.1, sin atribuir esa regla literal al documento de requisitos. RNF-05 y 14 sustentan la autorización. El plan exige el PATCH, no obliga a habilitar cambio de tipo en Frontend. Tránsito conserva las responsabilidades de RF-033 a RF-041 y no se convierte en ubicación nula por esta restricción.

Consistencia: PATCH bloquea Ubicacion FOR UPDATE y consulta después en READ COMMITTED. Las FK existentes adquieren KEY SHARE al crear referencias y esperan al PATCH; si la referencia confirma primero, PATCH la ve después de esperar. La migración 20261110000000_proteger_tipo_ubicacion_documental añade esa coordinación para JSON de Trabajo/GeneracionDocumento/GeneracionLai, bloqueando IDs únicos en orden y revalidando AULA en solicitudes/capturas que la requieren. Si PATCH gana, no puede publicarse después una nueva referencia documental que requiera el tipo AULA eliminado. Una transacción documental rechazada por esta restricción no tiene publicación exitosa; no se incorpora un DTO de error nuevo a Plataforma. Las referencias JSON se comparan canónicamente sin distinguir mayúsculas en UUID.

No cambia schema.prisma, no requiere regenerar cliente ni rellena datos; conserva historia y documentos existentes. La migración debe acompañar el despliegue del backend: la comprobación de existencia sin los bloqueos de referencias JSON no basta para asegurar esa carrera. La protección es del recorrido PATCH; no se autoriza modificar tipos mediante SQL manual ni se declaran políticas de borrado físico.

Verificación disponible desde backend:

```text
npm run verify:ubicaciones-tipo
npm run verify:ubicaciones-db-e2e
```

Primer comando ejecutado: 17 unitarias + 8 E2E HTTP correctas con persistencia simulada. Segundo comando rechazado antes de conectar: requiere TEST_DATABASE_URL de una base exclusiva identificada como prueba, distinta de DATABASE_URL, y TEST_DATABASE_CONFIRMED=true. Crea y limpia un esquema temporal y aplica migraciones. Sus 12 pruebas PostgreSQL están preparadas, no ejecutadas; no se declara migración validada ni aceptación integrada. El entregable 09 conserva sus demás pendientes.
