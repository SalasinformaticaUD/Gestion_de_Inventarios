# 33 — Diagnóstico temporal y verificaciones históricas documentales

## Preparación de solicitudes históricas

Las rutas GET /api/v1/solicitudes-historicas/{traspasos|bajas}/:id/preparacion añaden bienes[].diagnosticoTemporal. Se calcula con la fecha efectiva confirmada y la identidad vigente del vínculo. Si falta uno de esos datos, el diagnóstico del bien es null.

El diagnóstico incluye el intervalo administrativo registrado, los responsables inmediatamente anteriores al corte y hechos simultáneos o posteriores: asignaciones de ubicación y responsabilidad, verificaciones y registros de estado de baja. Muestra fecha, origen e identificador de cada hecho. Para un traspaso también contrasta el profesor que entrega con el responsable registrado. La consulta incluye hasta cinco hechos por tipo y bien e informa si hay más. Los datos provienen de la misma instantánea de lectura que la preparación.

Los hallazgos identifican fechas fuera del intervalo registrado, cierres posteriores y responsables ausentes, ambiguos o distintos. La operación conserva los indicadores de aplicación pendientes. Un hallazgo aporta evidencia para revisar el caso. El contrato operativo de precedencia y la resolución de discrepancias siguen abiertos.

## Verificación histórica documental

Fuente VERIFICACION_HISTORICA, adaptador versión 1. Un administrador global usa el recorrido de Importaciones con XLSX propio. El mapa explícito de hojas y columnas debe incluir elementoId o placa y los siguientes campos:

- ubicacionObservadaId, identificador del catálogo.
- fechaAntecedente, texto ISO 8601 con hora y zona explícita.
- revisorHistorico, nombre consignado en el documento.
- estadoAdministrativo, estadoOperativo, estadoObsolescencia, estadoUbicacion y estadoResponsabilidad, con los códigos del catálogo vigente.
- observacion opcional.

Ejemplo ficticio de creación de importación con el formato técnico de entrada:

```json
{
  "archivoId": "11111111-1111-4111-8111-111111111111",
  "fuente": "VERIFICACION_HISTORICA",
  "opciones": {
    "hojas": [{
      "nombre": "Verificaciones",
      "filaEncabezado": 1,
      "columnas": {
        "placa": "A",
        "ubicacionObservadaId": "B",
        "fechaAntecedente": "C",
        "revisorHistorico": "D",
        "estadoAdministrativo": "E",
        "estadoOperativo": "F",
        "estadoObsolescencia": "G",
        "estadoUbicacion": "H",
        "estadoResponsabilidad": "I",
        "observacion": "J"
      }
    }]
  }
}
```

Usar POST /api/v1/importaciones, procesar, consultar registros, confirmar y consolidar por los endpoints existentes. Una placa debe identificar un solo bien en todo el catálogo. Si se aporta también elementoId, ambos deben coincidir. Los estados inválidos, las fórmulas, las fechas futuras y los datos incompletos quedan fuera de las filas listas. Una fecha fuera de la vigencia registrada del bien o de la ubicación queda en conflicto y conserva las fechas de ambas fuentes para revisión. Filas del mismo elemento y fecha dentro del mismo archivo quedan como duplicadas cuando ambas serían consolidables.

Después de confirmar, el adaptador vuelve a leer los valores originales bajo bloqueo del bien y de la ubicación y comprueba que el resultado coincida con lo revisado. El resultado de la fila se guarda como ANTECEDENTE_DOCUMENTAL y se consulta en GET /api/v1/importaciones/:id/registros. Conserva identidad, ubicación observada, estados, observaciones, fecha original y normalizada, revisor histórico, actor de importación, archivo, hoja, fila y versión. Importaciones guarda ese resultado junto a su auditoría y gestiona el reintento de la misma fila. Una nueva importación desde un archivo diferente conserva su propia procedencia. Este recorrido no crea una verificación operativa ni proyecta estados al elemento.

## Verificación diferida

Se ejecutó la comprobación de tipos. Las pruebas funcionales, lint, compilación y PostgreSQL se reservan para el cierre solicitado. Esta ampliación no añade migraciones. La matriz conserva 30/32 implementados y 9/32 con aceptación suficiente.
