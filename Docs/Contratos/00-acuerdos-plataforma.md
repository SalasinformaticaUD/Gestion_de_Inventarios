# Acuerdos con Plataforma

**Estado: PROPUESTA. Marcar cada ítem [ ] pendiente / [x] acordado**

## 1. Repositorio

- [ ] Acordar responsable y fecha del esqueleto NestJS.
- [ ] Acordar la convención de ramas: `main` protegida, `feat/<modulo>/<tema>` y PR con un revisor de otro frente.
- [ ] Acordar la política de migraciones: una persona integra o `schema` por módulo.
- [ ] Acordar la versión de Node y de Prisma que usará todo el equipo.
- [ ] Acordar si la carpeta generada del cliente Prisma se versiona o se ignora.
- [ ] Confirmar la ubicación definitiva del backend; hoy es provisional en `backend/`.

## 2. Formato de errores

- [ ] Acordar el objeto con `statusCode`, `code`, `message`, `details` y `correlationId`.
- [ ] Acordar que `code` use `MAYÚSCULAS_CON_GUION_BAJO` y sea definido por módulo.
- [ ] Validar el ejemplo de `PLACA_DUPLICADA`.

**PROPUESTA — bloque ilustrativo, no código a implementar todavía:**

```text
{
  statusCode: 409,
  code: "PLACA_DUPLICADA",
  message: "La placa ya pertenece a un elemento vigente",
  details: {},
  correlationId: "<identificador de correlación>"
}
```

## 3. Paginación y filtros

- [ ] Acordar los parámetros `page`, `pageSize` y `buscar`.
- [ ] Acordar una respuesta con `data` y `meta {page, pageSize, total}`.
- [ ] Acordar el máximo de `pageSize`.

**PROPUESTA — bloque ilustrativo, no código a implementar todavía:**

```text
{ data: [...], meta: { page: ..., pageSize: ..., total: ... } }
```

## 4. Permisos y ámbito

- [ ] Acordar un decorador que declare módulo, acción y ámbito (`aula`).
- [ ] Definir cómo el guard obtiene las aulas del usuario.
- [ ] Definir cómo se lee el usuario actual.

**PROPUESTA — bloque ilustrativo, no código a implementar todavía:**

```text
Permiso(módulo, acción, ámbito: aula)
```

## 5. Almacenamiento

- [ ] Acordar un servicio para evidencias y fotografías.

**PROPUESTA — bloque ilustrativo, no código a implementar todavía:**

```text
guardar(buffer, nombre, mime) -> referencia
obtener(referencia) -> stream, mime
```

## 6. Auditoría

- [ ] Acordar un servicio de auditoría.

**PROPUESTA — bloque ilustrativo, no código a implementar todavía:**

```text
registrar(actorId, acción, recurso, recursoId, valoresAntes?, valoresDespués?, correlationId?)
```

## 7. Mocks mientras Plataforma entrega

- [ ] El Núcleo mockea almacenamiento, auditoría, guard de permisos y usuario actual.
- [ ] Acordar la fecha en que Plataforma reemplaza los mocks.

## Decisiones tomadas en reunión

| Fecha | Decisión | Quién |
| --- | --- | --- |
