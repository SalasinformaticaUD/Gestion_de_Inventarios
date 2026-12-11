# 36 — Identidad en mantenimientos y datos técnicos históricos

## Revisión por fila

- GET /api/v1/importaciones-historicas/:id/registros/:registroId/propuestas
- PATCH /api/v1/importaciones-historicas/:id/registros/:registroId/vinculo

Las rutas sirven a MANTENIMIENTO y HOJA_VIDA_HISTORICA, para administradores globales y lotes propios preprocesados. Devuelven hasta diez candidatos vigentes con nombre, placa, serie, ubicación actual y criterios coincidentes. Con placa, solo se muestran bienes con esa placa. Sin ella se usan los campos descriptivos o técnicos disponibles. La serie exacta tiene prioridad entre las propuestas. La consulta no escribe.

El PATCH recibe elementoId, justificacion y serie opcional acreditada. La serie del archivo prevalece sobre la aportada en la revisión. Una placa que figure en varios bienes del catálogo exige una serie que distinga el bien seleccionado, aunque los demás estén dados de baja. Si la placa del original no coincide con el bien, o la serie es discordante o sigue siendo ambigua, el vínculo se rechaza. Para las filas sin placa el operador acredita y justifica la selección. La revisión se guarda y audita en la misma transacción. Repetir la misma decisión devuelve la revisión existente. Cambiar la selección deja pendiente la confirmación de Importaciones. La consolidación vuelve a validar el vínculo bajo el bloqueo del bien y conserva su procedencia.

## Fuentes y precedencia

- MANTENIMIENTO admite nombre, marca, modelo, serie, codigoInterno y ubicacionId como columnas de identidad opcionales. La ubicación, si se mapea, es un UUID y sirve como indicio en las propuestas. El UUID explícito del elemento conserva su recorrido exacto. La importación agrega el antecedente de mantenimiento y conserva el estado operativo vigente.
- HOJA_VIDA_HISTORICA conserva el mapeo de la tabla BD del XLSM del contrato 17. El campo A puede estar vacío en la fila si el operador revisa el vínculo. Las columnas de serie, marca y modelo sirven para proponer candidatos. Se mantienen la detección de códigos repetidos en el archivo, la regla de completar campos ausentes y el rechazo de valores que contradicen los datos técnicos guardados. La revisión no admite reemplazar esos datos ni convertir un código contradictorio en placa válida.

Si un código del original no corresponde a la placa registrada, se requiere una equivalencia oficial o corrección de la fuente. Las fechas y columnas adicionales del libro institucional se incorporarán si se acuerda su significado y correspondencia. No se añade migración.

## Aceptación diferida

Ejecutar en un entorno exclusivo ambas fuentes desde la carga y el staging hasta la confirmación y consolidación. Cubrir placa única, placa reutilizada, serie ausente, distinta o repetida, ausencia de placa, cambio de serie tras revisar, código contradictorio, doble confirmación, cambio de permisos, rollback y conservación de una corrección técnica vigente. Incluir el XLSM institucional normalizado y el catálogo autorizado en la aceptación de correspondencias reales.
