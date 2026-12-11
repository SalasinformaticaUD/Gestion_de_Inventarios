import type { ConsultasOperativasApi, NivelBodega, ResumenBodega, ResumenMovimientos } from './contracts/modulos-paralelos-api';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/** Consultas de lectura para los tableros operativos; no modifica inventario ni kardex. */
@Injectable()
export class ReportesOperativosService implements ConsultasOperativasApi {
  constructor(private readonly prisma: PrismaService) {}

  async movimientos(): Promise<ResumenMovimientos> {
    const [enTransito, novedades, traspasosPendientes] = await Promise.all([
      this.prisma.movimientoInternoDetalle.count({ where: { estado: 'EN_TRANSITO' } }),
      this.prisma.movimientoInternoDetalle.count({ where: { estado: 'CON_NOVEDAD' } }),
      this.prisma.traspasoResponsabilidad.count({ where: { estado: { not: 'APLICADO' } } }),
    ]);
    return { enTransito, novedades, traspasosPendientes };
  }

  async bodega(): Promise<ResumenBodega> {
    const [insumos, entregasPendientes, categorias] = await Promise.all([
      this.prisma.insumoBodega.findMany({ select: { id: true, saldoNormalizado: true, inventarioInicialNormalizado: true } }),
      this.prisma.entregaBodega.count({ where: { estado: 'PENDIENTE' } }),
      this.prisma.categoriaBodega.findMany({ include: { insumos: { select: { saldoNormalizado: true, inventarioInicialNormalizado: true } } }, orderBy: { nombre: 'asc' } }),
    ]);
    const nivel = (saldo: number, base: number): NivelBodega => {
      const porcentaje = base === 0 ? 0 : Math.round((saldo / base) * 10000) / 100;
      return porcentaje >= 70 ? 'DISPONIBLE' : porcentaje >= 30 ? 'BAJO' : porcentaje > 0 ? 'CRITICO' : 'AGOTADO';
    };
    return {
      insumos: insumos.length,
      saldoNormalizado: insumos.reduce((total, insumo) => total + insumo.saldoNormalizado, 0),
      entregasPendientes,
      alertasCategoria: categorias.map((categoria) => {
        const saldo = categoria.insumos.reduce((total, insumo) => total + insumo.saldoNormalizado, 0);
        const base = categoria.insumos.reduce((total, insumo) => total + insumo.inventarioInicialNormalizado, 0);
        return { categoriaId: categoria.id, categoria: categoria.nombre, saldoNormalizado: saldo, nivel: nivel(saldo, base) };
      }),
    };
  }
}
