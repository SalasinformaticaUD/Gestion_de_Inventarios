# Planes de implementación - Sistema de Gestión de Inventarios

Fecha base: 20/10/2026

Este directorio contiene los planes de trabajo para los cuatro frentes definidos en el documento de requerimientos. Los planes toman como referencia la estructura utilizada en Gestión de Aulas y la adaptan al dominio de inventarios, a la arquitectura de monolito modular y al frontend compartido de Cosmos.

Los tiempos están expresados como una secuencia inicial de diez semanas. No representan una fecha contractual: sirven para ordenar dependencias, entregas e integración. El equipo puede ajustar la duración al terminar cada iteración sin alterar las reglas de negocio confirmadas.

---

## 1. Distribución del equipo

| Frente | Personas | Plan |
|---|---:|---|
| Frontend e integración visual | 2 | [01-plan-frontend-integracion-visual.md](01-plan-frontend-integracion-visual.md) |
| Núcleo de activos y documentos | 3 | [02-plan-nucleo-activos-documentos.md](02-plan-nucleo-activos-documentos.md) |
| Módulos paralelos | 2 | [03-plan-modulos-paralelos.md](03-plan-modulos-paralelos.md) |
| Plataforma, datos e integración | 1 | [04-plan-plataforma-datos-integracion.md](04-plan-plataforma-datos-integracion.md) |

Total: 8 personas.

---

## 2. Secuencia compartida

### Semana 1 - Contratos y bases

- [ ] Plataforma deja disponible el esqueleto NestJS, Prisma, configuración, autenticación y formato común de errores.
- [ ] Núcleo publica los contratos mínimos de elemento, ubicación, profesor responsable, estados y observaciones.
- [ ] Módulos paralelos publica los borradores de movimientos, traspasos, bajas y bodega.
- [ ] Frontend configura el nuevo aplicativo en la navegación común de Cosmos y prepara adaptadores con datos simulados.
- [ ] Todos acuerdan nombres, estados, permisos, paginación, filtros, carga y descarga de archivos.

### Semanas 2 a 6 - Desarrollo paralelo

- [ ] Núcleo implementa activos, responsables oficiales, conciliación, LAI, hojas de vida y mantenimiento.
- [ ] Módulos paralelos implementa movimientos, traspasos, bajas y bodega en dos líneas simultáneas.
- [ ] Plataforma implementa importaciones, archivos, auditoría, notificaciones y trabajos asíncronos.
- [ ] Frontend implementa los flujos con mocks contractuales y conecta cada API estable conforme se entrega.

### Semanas 7 y 8 - Integración funcional

- [ ] Sustituir mocks por API real.
- [ ] Ejecutar flujos completos entre módulos.
- [ ] Generar formatos oficiales con datos reales de prueba.
- [ ] Verificar permisos por acción y ámbito.
- [ ] Probar cargas, evidencias, alertas y notificaciones.

### Semanas 9 y 10 - Migración piloto y estabilización

- [ ] Importar una muestra representativa de cada tipo de archivo real.
- [ ] Resolver conflictos y datos incompletos sin recaptura masiva.
- [ ] Comparar visualmente cada exportación con su plantilla aprobada.
- [ ] Ejecutar pruebas de rendimiento, seguridad, respaldo y recuperación.
- [ ] Demostrar los criterios de aceptación del documento de requerimientos.

---

## 3. Dependencias que no se pueden invertir

1. El contrato de elemento y ubicación precede a movimientos, traspasos, bajas, LAI y hojas de vida.
2. El inventario oficial del profesor precede a la conciliación de responsabilidad y a la descripción oficial del LAI.
3. La carga de un traspaso firmado precede al cambio de profesor responsable.
4. La confirmación individual del destino precede al cambio de ubicación de cada elemento en un movimiento interno.
5. El modelo de presentación y unidad normalizada precede a aperturas, entregas, porcentajes y alertas de bodega.
6. El almacenamiento de archivos y el registro de trabajos preceden a importaciones y exportaciones masivas.
7. Los permisos y ámbitos de Cosmos preceden a la habilitación de acciones en producción.

---

## 4. Cobertura y propietario principal

| Alcance | Propietario principal | Colaboradores obligatorios |
|---|---|---|
| RF-001 a RF-032: activos, fuentes oficiales, conciliación, LAI y hojas de vida | Núcleo de activos y documentos | Plataforma para archivos/exportación; Frontend para operación |
| RF-033 a RF-052: movimientos, traspasos y bajas | Módulos paralelos - Línea A | Núcleo para cambios controlados; Plataforma para documentos y auditoría; Frontend |
| RF-053 a RF-068: bodega | Módulos paralelos - Línea B | Plataforma para importación, alertas y auditoría; Frontend |
| RF-069 a RF-082: importación y calidad de datos | Plataforma, datos e integración | Cada módulo funcional aporta parser semántico, validaciones y consolidación de su dominio; Frontend aporta revisión |
| RF-083 a RF-088: documentos y exportaciones | Plataforma para el motor; frente funcional para el contenido | Frontend para solicitud, seguimiento y descarga |
| RF-089 a RF-095: alertas, notificaciones y auditoría | Plataforma, datos e integración | Todos los módulos emiten eventos y condiciones; Frontend los presenta |
| Interfaz de RF-001 a RF-095 | Frontend e integración visual | Todos los frentes publican contratos y permisos |
| RNF-01 a RNF-18 | Responsabilidad compartida, coordinada por Plataforma | Cada frente demuestra los atributos aplicables a su módulo |

Que un frente sea propietario no autoriza a implementar directamente datos internos de otro módulo. La colaboración se realiza mediante contratos de servicio y DTOs acordados.

---

## 5. Acuerdos de integración para todos los frentes

- [ ] Cada funcionalidad publica ruta, método, entrada, respuesta, errores y permisos antes de conectarse.
- [ ] Los cambios de contrato se coordinan; no se corrigen unilateralmente desde frontend o desde otro módulo.
- [ ] Los módulos consumen servicios internos del monolito y no acceden directamente a tablas ajenas.
- [ ] Los datos incompletos no bloquean el flujo, salvo los mínimos expresamente definidos por la operación.
- [ ] La interfaz muestra `Información no disponible`; los documentos oficiales dejan vacío el campo.
- [ ] Los procesos críticos conservan actor, fecha, origen, valores anteriores y nuevos.
- [ ] Los archivos reales de referencia se prueban desde las primeras iteraciones.
- [ ] Una funcionalidad no se considera terminada solo porque responde la API: debe completar reglas, permisos, auditoría, pruebas y conexión con frontend.

---

## 6. Definición de terminado común

Una historia o módulo puede marcarse como terminado cuando:

- [ ] cumple los requerimientos funcionales y reglas de negocio asociados;
- [ ] tiene DTOs, validaciones y errores legibles;
- [ ] verifica permisos por acción y ámbito;
- [ ] conserva trazabilidad y evidencia cuando corresponde;
- [ ] incluye pruebas unitarias de reglas y al menos una prueba de integración del flujo principal;
- [ ] documenta su contrato y cualquier decisión nueva;
- [ ] no rompe las pruebas de los demás módulos;
- [ ] puede ser usado desde el frontend sin lógica de negocio duplicada;
- [ ] fue revisado por una persona distinta de su autor;
- [ ] fue demostrado con datos representativos y, si aplica, con un archivo institucional real.

---

## 7. Revisión semanal conjunta

Al final de cada semana:

- [ ] Cada frente muestra un incremento ejecutable, no solo archivos aislados.
- [ ] Se revisan bloqueos y cambios de contrato.
- [ ] Se actualizan los checklists de estos planes.
- [ ] Se ejecutan pruebas, compilación, lint y migraciones desde cero cuando corresponda.
- [ ] Se elige al menos un flujo cruzado para probar entre dos frentes.
- [ ] Se registran decisiones que cambien requisitos, datos o responsabilidades.

