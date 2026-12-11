# Checklist de entrada, salida y reversión del piloto

Plantilla operativa. Todas las casillas siguientes son evidencia pendiente de una ejecución; publicar esta plantilla no las completa. Registrar fecha, versión, responsable operativo, dueño funcional, responsable Cosmos, ventana, destino y referencias de evidencia sin secretos.

## Entrada

- [ ] Responsables y ventana confirmados; criterios funcionales de la muestra acordados.
- [ ] Base y almacenamiento separados de operación; preflight aprobado y destinos comprobados por operador.
- [ ] Configuración segura, Cosmos oficial y orígenes/red verificados.
- [ ] Release y assets conservados; instalación/build y cliente Prisma correctos.
- [ ] Respaldo conjunto verificado y destino de recuperación disponible; RPO/RTO acordados.
- [ ] Estado de migraciones comprobado; deploy/seed correctos sin estados inconclusos.
- [ ] API/worker saludables; acceso Storage y autorización verificados por flujo funcional.
- [ ] Política de parada del supervisor probada; confirmar salida de todas las instancias/escritores antes de respaldar, sin asumir hooks de señales.
- [ ] Archivo/muestra autorizado, hash y correspondencias exactas aprobadas; volumen inicial acotado.

## Ejecución y salida

- [ ] Registrar IDs de archivo, importación, trabajos, resultados y versión de adaptador/plantilla.
- [ ] Revisar staging; confirmar solo filas aprobadas y registrar omisiones/conflictos.
- [ ] Comprobar consolidación/publicación según contrato, procedencia y reintento sin duplicación.
- [ ] Generar, descargar y abrir resultados; comparar con muestra y datos esperados.
- [ ] Comprobar permisos/ámbitos con usuarios autorizados y denegaciones esperadas.
- [ ] Registrar volumen, errores y mediciones por escenario; no presentar datos sintéticos como p95 institucional.
- [ ] Comprobar alertas y recuperación controlada; no aceptar resultados parciales como completos.
- [ ] Dueño funcional registra conformidad o hallazgos; operador decide continuidad con evidencia.

Detener ampliación del piloto si hay identidad equivocada, datos fuera de ámbito, pérdida/duplicación de efectos, archivo incongruente, migración fallida o recuperación no verificada. Preservar evidencia y bloquear nuevas cargas hasta resolver el hallazgo.

## Reversión y recuperación

- [ ] Decisión de parada registrada; API, worker e integraciones escritoras detenidos por operador.
- [ ] Conservar release/configuración y evidencia del fallo sin exponer secretos.
- [ ] Evaluar compatibilidad del ejecutable previo y cuantificar cambios posteriores al respaldo.
- [ ] Responsable aprueba corte de recuperación y pérdida potencial; seleccionar unidad conjunta verificada.
- [ ] Restaurar en destino nuevo según contrato 14; no sobrescribir ni vaciar el origen.
- [ ] Verificar DB/archivos/asociaciones, migraciones, auditoría y acceso autorizado antes de habilitar.
- [ ] Cambiar destino/tráfico mediante mecanismo operativo, observar y registrar cierre/reconciliación de cargas.

Referencia: guía 22; recorrido de importación 20; métricas y alertas 21. Este documento no autoriza por sí mismo una restauración o la ejecución de cargas sobre operación.
