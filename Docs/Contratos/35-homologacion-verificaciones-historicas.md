# 35 — Homologación de verificaciones históricas y placas repetidas

## Formato admitido

El adaptador VERIFICACION_HISTORICA conserva el XLSX técnico y el mapa de columnas del contrato 33. La hoja y las letras se eligen al crear la importación. Los campos obligatorios siguen siendo el UUID de la ubicación observada, la fecha, el revisor que figura en el antecedente y los cinco estados del catálogo. Se admiten como columnas opcionales elementoId, placa, nombre, descripcion, marca, serie, codigoInterno y observacion. Cada hoja debe mapear un identificador o al menos un campo descriptivo de identidad. El archivo original y las celdas de origen se conservan en Importaciones.

Según la revisión institucional comunicada, actualmente no hay un formato institucional que soporte estas verificaciones. Para la operación actual se toma como referencia el registro manual del RF-009 mediante POST /api/v1/elementos/:id/verificaciones. El XLSX sigue disponible como formato técnico para un eventual antecedente de migración conforme al apartado 16.1. La necesidad de adaptar otro formato se revisará si aparece una fuente institucional.

## Propuestas y confirmación

- GET /api/v1/verificaciones-historicas/importaciones/:id/registros/:registroId/propuestas.
- PATCH /api/v1/verificaciones-historicas/importaciones/:id/registros/:registroId/vinculo.

Ambas rutas requieren administrador global y una importación propia preprocesada. Las propuestas pueden considerar el nombre o la descripción, marca, serie, código interno y la ubicación histórica registrada. Devuelven hasta diez candidatos y sus coincidencias. La búsqueda ordinaria explora hasta cincuenta bienes y reserva una consulta acotada para coincidencias exactas de serie. Si existe una placa original, los candidatos deben compartirla.

El PATCH recibe elementoId y justificacion, con serie opcional cuando se acredita con otro soporte. Una placa original exige serie para resolver manualmente la identidad. Si el archivo incluye una serie, se usa la del original. La serie debe coincidir con el dato técnico vigente del bien y distinguirlo de los demás con la misma placa. Los datos técnicos explícitos de Elemento prevalecen sobre el valor de HojaVida. Para una fila sin placa, se puede seleccionar un bien y justificar su identidad. Si el archivo trae un identificador explícito, se conserva la vía exacta. Revisar audita la selección y deja pendiente la confirmación habitual en Importaciones. La consolidación revalida placa, serie, identidad, vigencia y estados bajo bloqueo.

## Precedencia y precisión de fecha

RF-074 y RF-080 conservan la precedencia por fuente y fecha efectiva. Cuando dos verificaciones del mismo bien empatan en fecha efectiva o en el día porque falta la hora, se preservan los efectos del hecho registrado primero. Ambos antecedentes conservan su procedencia. La regla se aplica a la proyección de condición operativa y obsolescencia. Las restricciones de vigencia, traspasos y bajas siguen siendo las de los contratos existentes.

Una fecha con zona explícita conserva su instante. Una hora local ISO sin zona se interpreta en America/Bogota. Una fecha ISO sin hora conserva precisión DIA. Se usa el comienzo del día local como referencia técnica y se exige que todo el día esté dentro de la vigencia registrada del bien y de la ubicación. El historial expone la fecha original y la precisión en procedencia. Un límite de vigencia dentro del mismo día se envía a revisión.

## LAI y solicitudes históricas

El LAI admite revisar una placa repetida en el catálogo cuando la celda original de serie permite distinguir el bien elegido. Se mantienen los controles sobre fórmulas, filas duplicadas del archivo, presencia física y fecha. En traspasos y bajas las rutas existentes de propuestas muestran los candidatos de placa repetida y su serie. El PATCH vínculo admite serie acreditada por el operador y la revalida en preparación, consolidación y aplicación. Los profesores encargados conservan el trámite existente de selección de ambos responsables. Si dos bienes comparten la misma placa y serie, o el serial no está registrado, el vínculo ambiguo requiere depuración.

## Aceptación pendiente

En un esquema exclusivo, importar una verificación sin placa, confirmar el vínculo, consolidar y verificar original y auditoría. Incluir placa repetida con serie correcta, ausente o repetida, y cambio de serie después de revisar. Comprobar dos fechas iguales y la misma fecha con precisión distinta en ambos órdenes, una fecha posterior inequívoca y un día cortado por el inicio o fin de la vigencia. Cubrir acceso fuera de autoría, permisos globales, consolidación repetida y rollback. Validar con un registro institucional si se necesita admitir su formato sin conversión previa.
