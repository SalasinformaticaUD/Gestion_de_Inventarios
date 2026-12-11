import { bloquearInsumos } from './bloquear-insumos';
import type { Prisma } from '@prisma/client';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

export interface CrearInsumo { categoriaId: string; nombre: string; marca?: string; presentacion: string; factorUnidades: number; existenciasCerradas: number; unidadesSueltas: number; actorId: string; }

@Injectable()
export class BodegaService {
  constructor(private readonly prisma: PrismaService, private readonly eventos: EventosModulosParalelosService) {}
  async categorias() { return this.prisma.categoriaBodega.findMany({ orderBy: { nombre: 'asc' } }); }
  async listar(buscar?: string, categoria?: string, nivel?: string) {
    const items = await this.prisma.insumoBodega.findMany({ where: { ...(categoria ? { categoriaId: categoria } : {}), ...(buscar ? { OR: [{ nombre: { contains: buscar, mode: 'insensitive' } }, { marca: { contains: buscar, mode: 'insensitive' } }] } : {}) }, include: { categoria: true }, orderBy: { nombre: 'asc' } });
    const conNivel = items.map((item) => ({ ...item, ...this.aNivel(item.saldoNormalizado, item.inventarioInicialNormalizado) }));
    return nivel ? conNivel.filter((item) => item.nivel === nivel.toUpperCase()) : conNivel;
  }
  async detalle(id: string) { const item = await this.prisma.insumoBodega.findUnique({ where: { id }, include: { categoria: true } }); if (!item) throw new NotFoundException({ codigo: 'INSUMO_NO_ENCONTRADO' }); return { ...item, ...this.aNivel(item.saldoNormalizado, item.inventarioInicialNormalizado) }; }
  async crear(input: CrearInsumo) {
    return this.prisma.$transaction(tx => this.crearEnTransaccion(input, tx));
  }
  async crearEnTransaccion(input: CrearInsumo, tx: Prisma.TransactionClient) {
    if (!Number.isInteger(input.factorUnidades) || input.factorUnidades <= 0 || !Number.isInteger(input.existenciasCerradas) || input.existenciasCerradas < 0 || !Number.isInteger(input.unidadesSueltas) || input.unidadesSueltas < 0 || input.unidadesSueltas >= input.factorUnidades) throw new BadRequestException({ codigo: 'CANTIDAD_O_FACTOR_INVALIDO' });
    if (!Number.isSafeInteger(input.existenciasCerradas * input.factorUnidades + input.unidadesSueltas) || input.existenciasCerradas * input.factorUnidades + input.unidadesSueltas > 2147483647) throw new BadRequestException({ codigo: 'SALDO_FUERA_DE_RANGO' });
      await tx.$queryRaw`SELECT id FROM "CategoriaBodega" WHERE id = ${input.categoriaId}::uuid FOR UPDATE`;
      const duplicado = await tx.insumoBodega.findFirst({ where: { categoriaId: input.categoriaId, nombre: { equals: input.nombre.trim(), mode: 'insensitive' }, presentacion: { equals: input.presentacion.trim(), mode: 'insensitive' }, marca: input.marca?.trim() ? { equals: input.marca.trim(), mode: 'insensitive' } : null } });
      if (duplicado) throw new ConflictException({ codigo: 'INSUMO_DUPLICADO' });
      const categoria = await tx.categoriaBodega.findUnique({ where: { id: input.categoriaId } });
      if (!categoria) throw new NotFoundException({ codigo: 'CATEGORIA_NO_ENCONTRADA' });
      const saldo = input.existenciasCerradas * input.factorUnidades + input.unidadesSueltas;
      const insumo = await tx.insumoBodega.create({ data: { categoriaId: input.categoriaId, nombre: input.nombre, marca: input.marca, presentacion: input.presentacion, factorUnidades: input.factorUnidades, existenciasCerradas: input.existenciasCerradas, unidadesSueltas: input.unidadesSueltas, saldoNormalizado: saldo, inventarioInicialNormalizado: saldo, kardex: { create: { tipo: 'INVENTARIO_INICIAL', cerradasDelta: input.existenciasCerradas, unidadesDelta: input.unidadesSueltas, saldoNormalizado: saldo, actorId: input.actorId } } }, include: { categoria: true } });
      await this.eventos.auditar(tx, input.actorId, 'CREATE', 'InsumoBodega', insumo.id, { saldoNormalizado: saldo, categoriaId: insumo.categoriaId });
      return insumo;
  }
  async actualizar(id: string, input: Partial<Pick<CrearInsumo, 'nombre' | 'marca' | 'presentacion'>>, actorId?: string) {
    if ((input.nombre !== undefined && !input.nombre.trim()) || (input.presentacion !== undefined && !input.presentacion.trim())) throw new BadRequestException({ codigo: 'METADATOS_INSUMO_INVALIDOS' });
    return this.prisma.$transaction(async tx => {
      await bloquearInsumos(tx, [id]);
      const antes = await tx.insumoBodega.findUnique({ where: { id }, select: { nombre: true, marca: true, presentacion: true } });
      if (!antes) throw new NotFoundException({ codigo: 'INSUMO_NO_ENCONTRADO' });
      const actualizado = await tx.insumoBodega.update({ where: { id }, data: input });
      if (actorId) await this.eventos.auditar(tx, actorId, 'UPDATE', 'InsumoBodega', id, { nombre: actualizado.nombre, marca: actualizado.marca, presentacion: actualizado.presentacion }, antes);
      return actualizado;
    });
  }
  async kardex(id: string) { await this.detalle(id); return this.prisma.movimientoBodega.findMany({ where: { insumoId: id }, orderBy: { creadoEn: 'asc' } }); }
  async crearCategoria(nombre: string, actorId?: string) {
    if (!nombre.trim()) throw new BadRequestException({ codigo: 'NOMBRE_CATEGORIA_REQUERIDO' });
    try {
      return await this.prisma.$transaction(async tx => {
        const creada = await tx.categoriaBodega.create({ data: { nombre: nombre.trim() } });
        if (actorId) await this.eventos.auditar(tx, actorId, 'CREATE', 'CategoriaBodega', creada.id, { nombre: creada.nombre });
        return creada;
      });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') throw new ConflictException({ codigo: 'CATEGORIA_DUPLICADA' });
      throw error;
    }
  }
  async abrir(id: string, cantidad: number, actorId: string) {
    if (!Number.isInteger(cantidad) || cantidad <= 0) throw new BadRequestException({ codigo: 'CANTIDAD_INVALIDA' });
    return this.prisma.$transaction(async (tx) => {
      await bloquearInsumos(tx, [id]);
      const insumo = await tx.insumoBodega.findUnique({ where: { id } });
      if (!insumo) throw new NotFoundException({ codigo: 'INSUMO_NO_ENCONTRADO' });
      if (insumo.existenciasCerradas < cantidad) throw new ConflictException({ codigo: 'PRESENTACIONES_INSUFICIENTES' });
      const cerradas = insumo.existenciasCerradas - cantidad;
      const sueltas = insumo.unidadesSueltas + cantidad * insumo.factorUnidades;
      const actualizado = await tx.insumoBodega.update({ where: { id }, data: { existenciasCerradas: cerradas, unidadesSueltas: sueltas, kardex: { create: { tipo: 'APERTURA', cerradasDelta: -cantidad, unidadesDelta: cantidad * insumo.factorUnidades, saldoNormalizado: insumo.saldoNormalizado, actorId } } } });
      await this.eventos.auditar(tx, actorId, 'OPEN', 'InsumoBodega', id, { cantidad, saldoNormalizado: actualizado.saldoNormalizado });
      return actualizado;
    }, { isolationLevel: 'ReadCommitted' });
  }
  async reabastecer(id: string, cerradas: number, sueltas: number, actorId: string) {
    if (!Number.isInteger(cerradas) || !Number.isInteger(sueltas) || cerradas < 0 || sueltas < 0 || (cerradas === 0 && sueltas === 0)) throw new BadRequestException({ codigo: 'CANTIDAD_INVALIDA' });
    return this.prisma.$transaction(async (tx) => {
      await bloquearInsumos(tx, [id]);
      const insumo = await tx.insumoBodega.findUnique({ where: { id } }); if (!insumo) throw new NotFoundException({ codigo: 'INSUMO_NO_ENCONTRADO' });
      const totalSueltas = insumo.unidadesSueltas + sueltas; const cerradasExtra = Math.floor(totalSueltas / insumo.factorUnidades);
      const nuevasCerradas = insumo.existenciasCerradas + cerradas + cerradasExtra; const nuevasSueltas = totalSueltas % insumo.factorUnidades;
      const saldo = nuevasCerradas * insumo.factorUnidades + nuevasSueltas;
      const actualizado = await tx.insumoBodega.update({ where: { id }, data: { existenciasCerradas: nuevasCerradas, unidadesSueltas: nuevasSueltas, saldoNormalizado: saldo, inventarioInicialNormalizado: saldo, kardex: { create: { tipo: 'REABASTECIMIENTO', cerradasDelta: cerradas + cerradasExtra, unidadesDelta: nuevasSueltas - insumo.unidadesSueltas, saldoNormalizado: saldo, actorId } } } });
      await this.eventos.auditar(tx, actorId, 'RESTOCK', 'InsumoBodega', id, { saldoNormalizado: saldo }); return actualizado;
    }, { isolationLevel: 'ReadCommitted' });
  }
  async ajustar(id: string, cerradas: number, sueltas: number, motivo: string, observacion: string, actorId: string) {
    if (!motivo.trim() || !observacion.trim() || !Number.isInteger(cerradas) || !Number.isInteger(sueltas) || cerradas < 0 || sueltas < 0) throw new BadRequestException({ codigo: 'AJUSTE_INVALIDO' });
    return this.prisma.$transaction(async (tx) => {
      await bloquearInsumos(tx, [id]);
      const insumo = await tx.insumoBodega.findUnique({ where: { id } }); if (!insumo) throw new NotFoundException({ codigo: 'INSUMO_NO_ENCONTRADO' });
      const saldo = cerradas * insumo.factorUnidades + sueltas;
      const actualizado = await tx.insumoBodega.update({ where: { id }, data: { existenciasCerradas: cerradas, unidadesSueltas: sueltas, saldoNormalizado: saldo, kardex: { create: { tipo: 'AJUSTE', cerradasDelta: cerradas - insumo.existenciasCerradas, unidadesDelta: sueltas - insumo.unidadesSueltas, saldoNormalizado: saldo, actorId, motivo: motivo.trim(), observacion: observacion.trim() } } } });
      await this.eventos.auditar(tx, actorId, 'ADJUST', 'InsumoBodega', id, { saldoAnterior: insumo.saldoNormalizado, saldoNuevo: saldo, saldoNormalizado: saldo, motivo: motivo.trim(), observacion: observacion.trim() }); return actualizado;
    }, { isolationLevel: 'ReadCommitted' });
  }
  async nivel(id: string) { const insumo = await this.detalle(id); return this.aNivel(insumo.saldoNormalizado, insumo.inventarioInicialNormalizado); }
  async alertasCategoria() { const categorias = await this.prisma.categoriaBodega.findMany({ include: { insumos: { select: { saldoNormalizado: true, inventarioInicialNormalizado: true } } }, orderBy: { nombre: 'asc' } }); return categorias.map((categoria) => { const nivel = this.aNivel(categoria.insumos.reduce((s, i) => s + i.saldoNormalizado, 0), categoria.insumos.reduce((s, i) => s + i.inventarioInicialNormalizado, 0)); return { categoriaId: categoria.id, categoria: categoria.nombre, ...nivel, recomendacion: nivel.nivel === 'DISPONIBLE' ? 'SIN_REPOSICION' : 'EVALUAR_REPOSICION' }; }); }
  private aNivel(saldoNormalizado: number, base: number) { const porcentaje = base === 0 ? 0 : Math.round((saldoNormalizado / base) * 10000) / 100; const nivel = porcentaje >= 70 ? 'DISPONIBLE' : porcentaje >= 30 ? 'BAJO' : porcentaje > 0 ? 'CRITICO' : 'AGOTADO'; return { saldoNormalizado, inventarioInicialNormalizado: base, porcentaje, nivel }; }
}
