export interface Environment {
  DATABASE_URL: string;
  PORT: number;
  FRONTEND_URL: string;
  COSMOS_AUTH_MODE: 'JWKS' | 'ME';
  COSMOS_AUTH_ME_URL?: string;
  COSMOS_AULAS_MAP?: Record<string, string> | null;
  COSMOS_INVENTARIOS_SERVICE_TOKEN?: string;
  COSMOS_JWT_ISSUER?: string;
  COSMOS_JWT_AUDIENCE?: string;
  COSMOS_JWT_JWKS_URL?: string;
  COSMOS_AUTH_REQUIRED: boolean;
  COSMOS_ASSIGNMENTS_URL?: string;
  COSMOS_ASSIGNMENTS_TOKEN?: string;
  STORAGE_ROOT: string;
  MAX_FILE_SIZE_MB: number;
  MAX_PACKAGE_SIZE_MB: number;
}

export function validateEnvironment(input: Record<string, unknown>): Environment {
  const optionalString = (value: unknown): string | undefined => typeof value === 'string' && value.trim() ? value.trim() : undefined;
  const databaseUrl = optionalString(input.DATABASE_URL) ?? '';
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    throw new Error('DATABASE_URL debe ser una URL de PostgreSQL');
  }
  const port = Number(input.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT debe estar entre 1 y 65535');
  }
  const frontendUrl = optionalString(input.FRONTEND_URL) ?? 'http://localhost:3001';
  try {
    const url = new URL(frontendUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' ||
      url.username || url.password || url.search || url.hash) throw new Error();
  } catch {
    throw new Error('FRONTEND_URL debe ser un origen HTTP(S)');
  }
  const maxFileSize = Number(input.MAX_FILE_SIZE_MB ?? 10);
  if (!Number.isFinite(maxFileSize) || maxFileSize <= 0) {
    throw new Error('MAX_FILE_SIZE_MB debe ser positivo');
  }
  const maxPackageSize = Number(input.MAX_PACKAGE_SIZE_MB ?? 50);
  if (!Number.isFinite(maxPackageSize) || maxPackageSize <= 0 || maxPackageSize > 50) throw new Error('MAX_PACKAGE_SIZE_MB debe estar entre 0 y 50');
  const authMeUrl = optionalString(input.COSMOS_AUTH_ME_URL);
  if (authMeUrl) {
    try { const u = new URL(authMeUrl); if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.hash || u.search) throw new Error(); }
    catch { throw new Error('COSMOS_AUTH_ME_URL debe ser HTTP(S) sin credenciales, query ni fragmento'); }
  }
  const authMode = optionalString(input.COSMOS_AUTH_MODE) ?? 'JWKS';
  if (authMode !== 'JWKS' && authMode !== 'ME') throw new Error('COSMOS_AUTH_MODE debe ser JWKS o ME');
  if (authMode === 'ME' && !authMeUrl) throw new Error('COSMOS_AUTH_MODE=ME requiere COSMOS_AUTH_ME_URL');
  if (input.NODE_ENV === 'production' && authMode === 'ME' && !authMeUrl?.startsWith('https://')) throw new Error('Producción exige HTTPS para Cosmos ME');
  if (authMode === 'ME' && authMeUrl && !/\/auth\/me\/?$/.test(new URL(authMeUrl).pathname)) {
    throw new Error('COSMOS_AUTH_ME_URL debe apuntar a /auth/me para resolver el catálogo de aulas');
  }
  const mapaAulas = optionalString(input.COSMOS_AULAS_MAP);
  let aulasMap: Record<string, string> | null = null;
  if (mapaAulas) {
    try {
      const mapa: unknown = JSON.parse(mapaAulas);
      if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) throw new Error();
      const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
      const pares = Object.entries(mapa);
      if (pares.some(([a, b]) => !uuid.test(a) || typeof b !== 'string' || !uuid.test(b))) throw new Error();
      aulasMap = Object.fromEntries(pares.map(([a, b]) => [a.toLowerCase(), (b as string).toLowerCase()]));
      if (Object.keys(aulasMap).length !== pares.length || new Set(Object.values(aulasMap)).size !== pares.length) throw new Error();
    } catch {
      throw new Error('COSMOS_AULAS_MAP debe ser un objeto JSON con equivalencias UUID de aula uno a uno');
    }
  }
  const authRequired = input.COSMOS_AUTH_REQUIRED === 'true';
  const serviceToken = optionalString(input.COSMOS_INVENTARIOS_SERVICE_TOKEN);
  if (serviceToken && (serviceToken.length < 32 || /\s/.test(serviceToken) ||
      !authMeUrl || !/\/auth\/me\/?$/.test(new URL(authMeUrl).pathname) ||
      (input.NODE_ENV === 'production' && !authMeUrl.startsWith('https://')))) {
    throw new Error('COSMOS_INVENTARIOS_SERVICE_TOKEN requiere un secreto de al menos 32 caracteres y la URL de /auth/me (HTTPS en producción)');
  }
  if (input.NODE_ENV === 'production' && !authRequired) throw new Error('Producción exige COSMOS_AUTH_REQUIRED=true');
  const jwtIssuer = optionalString(input.COSMOS_JWT_ISSUER);
  const jwtAudience = optionalString(input.COSMOS_JWT_AUDIENCE);
  const jwksUrl = optionalString(input.COSMOS_JWT_JWKS_URL);
  if (authRequired && authMode === 'JWKS' && (!jwtIssuer || !jwtAudience || !jwksUrl)) {
    throw new Error('COSMOS_JWT_ISSUER, COSMOS_JWT_AUDIENCE y COSMOS_JWT_JWKS_URL son obligatorios cuando COSMOS_AUTH_REQUIRED=true');
  }
  if (jwksUrl) {
    try {
      const url = new URL(jwksUrl);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) throw new Error();
    } catch { throw new Error('COSMOS_JWT_JWKS_URL debe ser una URL HTTP(S) sin credenciales ni fragmento'); }
  }
  return {
    DATABASE_URL: databaseUrl,
    PORT: port,
    FRONTEND_URL: new URL(frontendUrl).origin,
    COSMOS_AUTH_MODE: authMode,
    COSMOS_AUTH_ME_URL: authMeUrl,
    COSMOS_AULAS_MAP: aulasMap,
    COSMOS_INVENTARIOS_SERVICE_TOKEN: serviceToken,
    COSMOS_JWT_ISSUER: jwtIssuer,
    COSMOS_JWT_AUDIENCE: jwtAudience,
    COSMOS_JWT_JWKS_URL: jwksUrl,
    COSMOS_AUTH_REQUIRED: authRequired,
    COSMOS_ASSIGNMENTS_URL: optionalString(input.COSMOS_ASSIGNMENTS_URL),
    COSMOS_ASSIGNMENTS_TOKEN: optionalString(input.COSMOS_ASSIGNMENTS_TOKEN),
    STORAGE_ROOT: optionalString(input.STORAGE_ROOT) ?? './storage',
    MAX_FILE_SIZE_MB: maxFileSize,
    MAX_PACKAGE_SIZE_MB: maxPackageSize,
  };
}

