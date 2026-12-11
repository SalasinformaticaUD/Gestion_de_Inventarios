import type { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { MantenimientosService } from './mantenimientos.service';
import { ProfesoresResponsablesService } from '../profesores-responsables/profesores-responsables.service';
import { ProfesoresResponsablesController } from '../profesores-responsables/profesores-responsables.controller';
import { MantenimientosController } from './mantenimientos.controller';

const usuario: UsuarioCosmos = { id: 'capturista', administrador: true, aulas: new Set(), bodegas: new Set(), permisos: new Set() };
const comando = { tipo: 'PREVENTIVO', descripcion: 'Limpieza', responsable: 'Técnico histórico',
  realizadoEn: new Date('2025-01-02'), evidenciaIds: [], actorId: 'suplantado' };

function entorno(falla = false) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    profesorResponsable: {
      create: jest.fn().mockResolvedValue({ id: 'profesor', nombre: 'Nuevo' }),
      findUnique: jest.fn().mockResolvedValue({ id: 'profesor', nombre: 'Anterior' }),
      update: jest.fn().mockResolvedValue({ id: 'profesor', nombre: 'Nuevo' }),
    },
    elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'elemento', vigenteHasta: null, estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO' }), update: jest.fn() },
    mantenimiento: { create: jest.fn().mockResolvedValue({ id: 'mantenimiento', ...comando }),
      findUnique: jest.fn().mockResolvedValue({ elementoId: 'elemento' }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'mantenimiento', descripcion: 'Anterior', resultado: null }),
      update: jest.fn().mockResolvedValue({ id: 'mantenimiento', descripcion: 'Corregido', resultado: 'Limpio' }) },
  };
  let confirmadas = 0;
  const prisma = { $transaction: async (op: (cliente: typeof tx) => Promise<unknown>) => {
    const resultado = await op(tx); confirmadas++; return resultado;
  } } as unknown as PrismaService;
  const registrar = falla ? jest.fn().mockRejectedValue(new Error('auditoría caída')) : jest.fn().mockResolvedValue(undefined);
  const audit = { registrar } as unknown as AuditService;
  return { tx, prisma, audit, registrar, confirmadas: () => confirmadas };
}

describe('Actor y auditoría transaccional de profesores y mantenimiento', () => {
  it('audita alta de profesor y propaga el usuario desde el controlador ignorando actor del cuerpo', async () => {
    const e = entorno();
    const servicio = new ProfesoresResponsablesService(e.prisma, e.audit);
    const controlador = new ProfesoresResponsablesController(servicio, undefined!, undefined!);
    await controlador.crear({ nombre: 'Nuevo', actorId: 'ajeno' }, usuario);
    expect(e.registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: usuario.id, accion: 'CREATE', valoresDespues: { id: 'profesor', nombre: 'Nuevo' } }), e.tx);
  });

  it('audita los valores anterior y posterior del profesor', async () => {
    const e = entorno();
    await new ProfesoresResponsablesService(e.prisma, e.audit).actualizar('profesor', { nombre: 'Nuevo' }, usuario);
    expect(e.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'UPDATE', actorId: usuario.id,
      valoresAntes: { id: 'profesor', nombre: 'Anterior' }, valoresDespues: { id: 'profesor', nombre: 'Nuevo' } }), e.tx);
  });

  it('audita creación sin transición y conserva responsable distinto del actor', async () => {
    const e = entorno();
    const servicio = new MantenimientosService(e.prisma, e.audit);
    await new MantenimientosController(servicio).crear('elemento', { ...comando, realizadoEn: comando.realizadoEn.toISOString() }, usuario);
    expect(e.tx.mantenimiento.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ responsable: 'Técnico histórico' }) }));
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
    expect(e.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'CREATE', actorId: usuario.id }), e.tx);
  });

  it('audita correcciones sin alterar historia ni responsable', async () => {
    const e = entorno();
    await new MantenimientosService(e.prisma, e.audit).actualizar('mantenimiento', { descripcion: 'Corregido', resultado: 'Limpio' }, usuario);
    expect(e.registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: usuario.id, accion: 'UPDATE',
      valoresAntes: { id: 'mantenimiento', descripcion: 'Anterior', resultado: null },
      valoresDespues: { id: 'mantenimiento', descripcion: 'Corregido', resultado: 'Limpio' } }), e.tx);
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
  });

  it.each(['profesor crear', 'profesor actualizar', 'mantenimiento crear', 'mantenimiento actualizar'])('propaga fallo de auditoría y no confirma la transacción: %s', async (caso) => {
    const e = entorno(true);
    const profesores = new ProfesoresResponsablesService(e.prisma, e.audit);
    const mantenimientos = new MantenimientosService(e.prisma, e.audit);
    const operaciones: Record<string, () => Promise<unknown>> = {
      'profesor crear': () => profesores.crear({ nombre: 'Nuevo' }, usuario),
      'profesor actualizar': () => profesores.actualizar('profesor', { nombre: 'Nuevo' }, usuario),
      'mantenimiento crear': () => mantenimientos.crear('elemento', comando, usuario),
      'mantenimiento actualizar': () => mantenimientos.actualizar('mantenimiento', { descripcion: 'Corregido' }, usuario),
    };
    await expect(operaciones[caso]()).rejects.toThrow('auditoría caída');
    expect(e.confirmadas()).toBe(0);
    expect(e.registrar.mock.calls[0][1]).toBe(e.tx);
  });
});
