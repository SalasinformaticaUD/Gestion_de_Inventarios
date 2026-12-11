# Exportaciones controladas y permisos — semanas 9/10

Comprobación puntual del 09/11/2026. Comandos ejecutados desde backend: npm run build; node scripts/verify-hoja-vida-pdf.cjs --lote; node scripts/verify-week12-focused.cjs. Reutilizan infraestructura existente, sin nueva suite ni dependencias.

## Exportaciones conservadas

Renderer PDF e hilos reales, servicios documentales reales con Prisma/Storage/lease simulados. Se generaron y reabrieron documentos con foto proporcional, sin foto y 22 mantenimientos; lote con dos elegibles, exclusiones, reintento sin duplicación y fallo de un documento conservando el válido. Se verificó captura estable tras cambios, compensación de asociación y descarga pendiente 409. Las salidas se conservan en backend/.temp/hv-pdf-qa, ignorado por Git. Son datos sintéticos; no son exportaciones institucionales del piloto. El script reutiliza nombres y puede reemplazar estas salidas en otra ejecución; conservar copia autorizada fuera de esa carpeta si se necesita evidencia inmutable.

| Archivo | Bytes | SHA-256 de esta ejecución |
| --- | ---: | --- |
| con-foto.pdf | 75103 | b800578f41c7343bb34930eec325e41e72c4eaa38e88689824b4b72e2c0099f4 |
| sin-foto.pdf | 74326 | 0cfd8c3c119df95516cc6dd5ee845cdc56dbdfc00aff2db64b884da40740ed8a |
| muchos-mantenimientos.pdf | 89341 | 5f4a4c10ef3bc629ebc2364ff773fd1405fc4fd2cc9b75caf06d5fc8dac48aea |
| lote-LOTE-01.pdf | 89333 | 6b0d619f998fc7788c05632e66d4f43432bb8407a14655136dac8b765fbf5ebe |
| lote-LOTE-02.pdf | 88818 | f93ec6dabd8b187eb4ce1b71b9160d5df5ced44c017b06bbb5c792f8ba01bf8e |

## Permisos comprobados

Identidad técnica con DOCUMENTO_HOJA_VIDA_GENERAR y aula de control: solicitud/consulta/descarga admitidas. Usuario ajeno: consulta 404. Mismo usuario sin ámbito: solicitud/descarga 403. Sin permiso documental: rechazo 403. Lote y resultados hijos conservan propiedad/ámbito. Guard de permisos real rechaza ELEMENTO_EDITAR cuando el lector solo tiene INVENTARIO_CONSULTAR; servicio de autorización rechaza aula ajena y suplantación de actor. Cabeceras de autenticación malformadas devuelven 401 en comprobación directa del guard.

Son comprobaciones directas de servicios/guards, no sesiones HTTP oficiales ni aceptación Cosmos. El verificador JWT, la base y Storage no se ejercitaron como infraestructura real. No se acredita revocación, usuario activo o todas las combinaciones de todos los módulos.

## Cierre y continuidad

Se marcan dos subtareas técnicas en Plan 04. Las tareas originales de exportaciones reales y permisos con usuarios del piloto permanecen abiertas. Para cerrarlas: ambiente separado/configuración oficial del contrato 20, muestra aprobada y usuarios de dos ámbitos con permisos diferentes; solicitar documentos por HTTP, comprobar Jobs/Storage persistentes, descargas y denegaciones por rutas documentales y genéricas, conservar resultados/hash/conformidad funcional. No usar base operativa como sustituto de aceptación.
