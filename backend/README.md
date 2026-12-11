# Backend de Gestión de Inventarios

Guía operativa vigente: [despliegue, migraciones y diagnóstico](../Docs/Contratos/22-guia-operacion-piloto.md). Preparación y evidencia: [checklist del piloto](../Docs/Contratos/23-checklist-piloto-plataforma.md). Para recuperación completa usar respaldo conjunto de base y archivos según contrato 14; backup:database respalda únicamente PostgreSQL. Las instrucciones de desarrollo siguientes no sustituyen la configuración oficial Cosmos del despliegue.

Aplicación NestJS con PostgreSQL y Prisma. Requiere Node.js y una base PostgreSQL accesible.

## Entorno

Copie `.env.example` a `.env` y configure `DATABASE_URL` con credenciales locales. No publique `.env`. `FRONTEND_URL` debe ser el origen exacto del frontend autorizado para CORS. Las variables JWT de Cosmos están reservadas hasta confirmar su contrato.

## Desarrollo

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run start:dev
```

La API usa `/api/v1`; salud: `GET /api/v1/health`; OpenAPI: `/api/docs` y `/api/docs-json`.

## Verificación

```bash
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run verify:migrations
npm run verify:platform-transactions
npm run verify:restore
```

`verify:migrations` crea un esquema PostgreSQL temporal, aplica todas las migraciones, ejecuta dos veces el seed para comprobar idempotencia, comprueba un rollback transaccional y elimina el esquema. No restablece la base operativa. Los contratos y límites de la Semana 1 están en `Docs/Contratos/01-plataforma-semana-1.md` desde la raíz del repositorio.

El seed mantiene únicamente el catálogo de acciones de Inventarios. No crea usuarios, roles ni asignaciones: esas decisiones pertenecen a Cosmos.

Antes de aplicar migraciones a una base con datos, ejecute `npm run backup:database`. El respaldo queda en `.temp/`, que está ignorado por Git. `verify:restore` ensaya la recuperación en un esquema temporal; no modifica la base operativa.
