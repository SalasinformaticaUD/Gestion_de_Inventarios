import { CosmosJwtService } from './cosmos-jwt.service';
import { ConfigService } from '@nestjs/config';
import { CosmosEstadoService } from './cosmos-estado.service';
const usuario = { id: 'u', administrador: true, permisos: new Set(['INVENTARIO_CONSULTAR','PERMISOS_ADMINISTRAR']), aulas: new Set(['aula']), bodegas: new Set<string>() };
const aulaPropia = '11111111-1111-4111-8111-111111111111';
const aulaAjena = '22222222-2222-4222-8222-222222222222';
const ubicacionInventarios = '33333333-3333-4333-8333-333333333333';
const perfil = { id: 'u', permisos: ['INVENTARIO_CONSULTAR'], roles: [] };
const json = (value: unknown) => new Response(JSON.stringify(value));
describe('GET oficial auth/me (HTTP sustituido)', () => {
  const service = new CosmosEstadoService(new ConfigService({ COSMOS_AUTH_ME_URL: 'https://cosmos.invalid/auth/me' }));
  afterEach(() => jest.restoreAllMocks());
  it('usuario activo conserva solo permisos actuales', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 'u', permisos: ['INVENTARIO_CONSULTAR'], roles: [] })));
    const r = await service.comprobar('token', usuario); expect([...r.permisos]).toEqual(['INVENTARIO_CONSULTAR']); expect(r.administrador).toBe(false);
  });
  it('cuenta pierde acceso entre consulta y siguiente operación', async () => {
    jest.spyOn(globalThis,'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ id: 'u', permisos: [], roles: [] }))).mockResolvedValueOnce(new Response('',{ status: 401 }));
    await expect(service.comprobar('token', usuario)).resolves.toMatchObject({ id: 'u' }); await expect(service.comprobar('token', usuario)).rejects.toThrow();
  });
  it('identidad discordante es rechazo', async () => { jest.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 'otro', permisos: [], roles: [] }))); await expect(service.comprobar('token', usuario)).rejects.toThrow(); });
  it('caída de Cosmos no permite acceso', async () => { jest.spyOn(globalThis,'fetch').mockRejectedValue(new Error('sin red')); await expect(service.comprobar('token', usuario)).rejects.toThrow(); });
  it('modo ME autentica Bearer real por contrato remoto sin JWKS ni confiar en claims del cliente', async () => {
    const fetch = jest.spyOn(globalThis,'fetch').mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(json([
      { id: aulaPropia, responsable: { id: 'u' } },
      { id: aulaAjena, responsable: { id: 'otro' } },
    ]));
    const jwt = new CosmosJwtService(new ConfigService({ COSMOS_AUTH_REQUIRED: true, COSMOS_AUTH_MODE: 'ME', COSMOS_AUTH_ME_URL: 'https://cosmos.invalid/auth/me' }));
    const r = await jwt.verificar('bearer-opaco-validado-por-cosmos');
    expect(r.id).toBe('u');expect([...r.aulas]).toEqual([aulaPropia]);expect(r.bodegas.size).toBe(0);
    expect(fetch).toHaveBeenCalledWith('https://cosmos.invalid/auth/me',expect.objectContaining({ headers: { authorization: 'Bearer bearer-opaco-validado-por-cosmos' } }));
    expect(fetch).toHaveBeenCalledWith('https://cosmos.invalid/aulas', expect.objectContaining({
      headers: { authorization: 'Bearer bearer-opaco-validado-por-cosmos' }, redirect: 'error',
    }));
  });
  it('traduce UUID mediante el mapa explícito y no concede aulas fuera del mapa', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(json([
      { id: aulaPropia, responsable: { id: 'u' } },
      { id: aulaAjena, responsable: { id: 'u' } },
    ]));
    const configurado = new CosmosEstadoService(new ConfigService({
      COSMOS_AUTH_ME_URL: 'https://cosmos.invalid/api/auth/me',
      COSMOS_AULAS_MAP: { [aulaPropia]: ubicacionInventarios },
    }));
    expect([...(await configurado.autenticar('token')).aulas]).toEqual([ubicacionInventarios]);
    expect(fetch).toHaveBeenNthCalledWith(2, 'https://cosmos.invalid/api/aulas', expect.any(Object));
  });

  it('relee la asignación al cambiar de responsable', async () => {
    jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(json([{ id: aulaPropia, responsable: { id: 'u' } }]))
      .mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(json([{ id: aulaPropia, responsable: { id: 'otro' } }]));
    expect([...(await service.autenticar('token')).aulas]).toEqual([aulaPropia]);
    expect([...(await service.autenticar('token')).aulas]).toEqual([]);
  });

  it('mantiene el acceso global sin consultar el catálogo de aulas', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ ...perfil, roles: ['ADMINISTRADOR'] }));
    await expect(service.autenticar('token')).resolves.toMatchObject({ administrador: true, aulas: new Set() });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(['BODEGA_CONSULTAR', 'BODEGA_INGRESAR', 'BODEGA_ENTREGAR', 'BODEGA_AJUSTAR'])(
    'el permiso %s concede el ámbito de la bodega única y conserva solo la acción autorizada', async permiso => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ ...perfil, permisos: [permiso] })).mockResolvedValueOnce(json([]));
      const actual = await service.autenticar('token');
      expect(actual.bodegas).toEqual(new Set(['BODEGA']));
      expect(actual.permisos).toEqual(new Set([permiso]));
    },
  );

  it('deja el ámbito vacío si Cosmos deniega consultar el catálogo', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(service.autenticar('token')).resolves.toMatchObject({ aulas: new Set(), permisos: new Set(perfil.permisos) });
  });

  it.each([
    [401, 'COSMOS_ACCESO_REVOCADO'],
    [503, 'COSMOS_AULAS_NO_DISPONIBLES'],
  ])('no concede ámbitos si el catálogo responde %s', async (status, codigo) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(new Response(null, { status }));
    await expect(service.autenticar('token')).rejects.toMatchObject({ response: { codigo } });
  });

  it('rechaza el catálogo con identificadores duplicados', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(perfil)).mockResolvedValueOnce(json([
      { id: aulaPropia, responsable: null }, { id: aulaPropia, responsable: { id: 'u' } },
    ]));
    await expect(service.autenticar('token')).rejects.toMatchObject({ response: { codigo: 'COSMOS_AULAS_RESPUESTA_INVALIDA' } });
  });
  it('modo ME rechaza cuenta desactivada antes de otorgar identidad', async () => {
    jest.spyOn(globalThis,'fetch').mockResolvedValue(new Response('',{status:401}));
    const jwt = new CosmosJwtService(new ConfigService({ COSMOS_AUTH_REQUIRED:true,COSMOS_AUTH_MODE:'ME',COSMOS_AUTH_ME_URL:'https://cosmos.invalid/auth/me' }));
    await expect(jwt.verificar('token')).rejects.toThrow();
  });});
