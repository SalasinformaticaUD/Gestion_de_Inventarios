import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

describe('EventosModulosParalelosService', () => {
  const tx = {} as never;
  it('persiste una auditoría con fuente del módulo', async () => {
    const registrar = jest.fn().mockResolvedValue(undefined);
    const service = new EventosModulosParalelosService(
      { registrar } as never, {} as never, {} as never, {} as never,
    );
    await service.auditar(tx, 'usuario-1', 'MOVE', 'MovimientoInterno', 'mov-1', { estado: 'ABIERTO' });
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'usuario-1', accion: 'MOVE', fuente: 'MODULOS_PARALELOS', entidadId: 'mov-1',
    }), tx);
  });

  it('publica y resuelve la alerta idempotente de una novedad', async () => {
    const publicar = jest.fn().mockResolvedValue(undefined);
    const resolver = jest.fn().mockResolvedValue(undefined);
    const registrar = jest.fn().mockResolvedValue(undefined);
    const service = new EventosModulosParalelosService({ registrar } as never, { publicar, resolver } as never, {} as never, {} as never);
    await service.novedadMovimiento(tx, 'mov-1', 'det-1', 'aula-1', 'usuario-1', 'Falta cable');
    await service.resolverNovedadMovimiento(tx, 'mov-1', 'det-1', 'usuario-2');
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ clave: 'movimiento:mov-1:detalle:det-1:novedad', ambito: 'aula-1' }), tx);
    expect(resolver).toHaveBeenCalledWith('movimiento:mov-1:detalle:det-1:novedad', 'usuario-2', tx);
  });

  it('notifica individualmente al actor y a los usuarios asignados a origen y destino', async () => {
    const publicar = jest.fn().mockResolvedValue(undefined);
    const usuariosAsignados = jest.fn().mockResolvedValue(['origen-usuario', 'destino-usuario', 'actor']);
    const service = new EventosModulosParalelosService(
      {} as never, {} as never, { publicar } as never, { usuariosAsignados } as never,
    );

    await service.notificarMovimiento({
      eventoClave: 'movimiento:m1:creado', tipo: 'MOVIMIENTO_CREADO', enlace: '/inventarios/movimientos/m1',
      actorId: 'actor', origenes: ['aula-origen', 'aula-origen'], destinoId: 'aula-destino',
    });

    expect(usuariosAsignados).toHaveBeenCalledWith({ aulas: ['aula-origen', 'aula-destino'] });
    expect(publicar).toHaveBeenCalledTimes(3);
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ destinatarioId: 'actor', eventoClave: 'movimiento:m1:creado:usuario:actor' }));
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ destinatarioId: 'origen-usuario' }));
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ destinatarioId: 'destino-usuario' }));
  });

  it('notifica individualmente al actor y a los usuarios asignados al ámbito de bodega', async () => {
    const publicar = jest.fn().mockResolvedValue(undefined);
    const usuariosAsignados = jest.fn().mockResolvedValue(['bodeguero-1', 'actor']);
    const service = new EventosModulosParalelosService(
      {} as never, {} as never, { publicar } as never, { usuariosAsignados } as never,
    );

    await service.notificarBodega({
      eventoClave: 'bodega:entrega:ent-1:confirmada',
      tipo: 'ENTREGA_CONFIRMADA',
      enlace: '/bodega/entregas/ent-1',
      actorId: 'actor',
      bodegaId: 'bodega-central',
    });

    expect(usuariosAsignados).toHaveBeenCalledWith({ bodegas: ['bodega-central'] });
    expect(publicar).toHaveBeenCalledTimes(2);
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ destinatarioId: 'actor', eventoClave: 'bodega:entrega:ent-1:confirmada:usuario:actor' }));
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ destinatarioId: 'bodeguero-1' }));
  });
});
