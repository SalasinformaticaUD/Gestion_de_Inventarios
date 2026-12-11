import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { BodegaApi, CrearInsumoInicial, InsumoInicialCreado, TransaccionBodega } from './contracts/modulos-paralelos-api';
import { BodegaService } from './bodega.service';
@Injectable()
export class BodegaApiService implements BodegaApi {
  constructor(private readonly bodega: BodegaService) {}
  async registrarInicial(comando: CrearInsumoInicial, contexto: TransaccionBodega): Promise<InsumoInicialCreado> {
    if (!contexto || typeof contexto !== 'object' || !('$queryRaw' in contexto) || typeof contexto.$queryRaw !== 'function' || '$transaction' in contexto) throw new TypeError('TRANSACCION_BODEGA_REQUERIDA');
    const creado = await this.bodega.crearEnTransaccion(comando, contexto as Prisma.TransactionClient);
    return { id: creado.id, saldoNormalizado: creado.saldoNormalizado };
  }
}
