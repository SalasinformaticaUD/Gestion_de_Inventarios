import { HttpCode } from '@nestjs/common';
import { ConciliacionInventariosWorker } from './conciliacion-inventarios.worker';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { cuerpoConActor } from '../domain/autorizar-escritura';
import { ConciliacionService } from './conciliacion.service';
import { ResolverConflictosService } from './resolver-conflictos.service';

function actor(cuerpo: unknown): string {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo) ||
      !('actorId' in cuerpo) || typeof cuerpo.actorId !== 'string' || cuerpo.actorId.trim() === '') {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: 'actorId' });
  }
  return cuerpo.actorId.trim();
}

function numero(valor: string | undefined, defecto: number, maximo: number, campo: string): number {
  if (valor === undefined) return defecto;
  const convertido = Number(valor);
  if (!Number.isSafeInteger(convertido) || convertido < 1 || convertido > maximo) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  }
  return convertido;
}

function opcion(valor: string | undefined, campo: string, permitidos: readonly string[]): string | undefined {
  if (valor === undefined) return undefined;
  if (!permitidos.includes(valor)) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  return valor;
}

function resolverDto(cuerpo: unknown) {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }
  const datos = cuerpo as Record<string, unknown>;
  const texto = (campo: string) => {
    const valor = datos[campo];
    if (typeof valor !== 'string' || valor.trim() === '') {
      throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo });
    }
    return valor.trim();
  };
  return { profesorResponsableId: texto('profesorResponsableId'),
    justificacion: texto('justificacion'), actorId: texto('actorId') };
}

@Controller('conciliacion')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class ConciliacionController {
  constructor(private readonly conciliacion: ConciliacionService,
    private readonly resolverConflictos: ResolverConflictosService, private readonly inventariosWorker: ConciliacionInventariosWorker) {}

  @Post('elementos/:id')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  conciliar(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.conciliacion.conciliar(id, actor(cuerpoConActor(cuerpo, usuario)));
  }

  @Post('inventarios/:inventarioId')
  @HttpCode(202)
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  conciliarInventario(@Param('inventarioId', ParseUUIDPipe) inventarioId: string, @Body() cuerpo: unknown,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    const datos = cuerpoConActor(cuerpo, usuario);
    return this.inventariosWorker.solicitar(inventarioId, actor(datos), datos.claveIdempotencia);
  }

  @Get('pendientes')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  pendientes(
    @Query('pagina') pagina?: string,
    @Query('tamano') tamano?: string,
    @Query('origen') origen?: string,
    @Query('campoFaltante') campoFaltante?: string,
    @Query('severidad') severidad?: string,
    @Query('estadoRevision') estadoRevision?: string,
  ) {
    return this.conciliacion.pendientes(
      numero(pagina, 1, 1_000_000, 'pagina'),
      numero(tamano, 25, 100, 'tamano'),
      {
        origen: opcion(origen, 'origen', ['ALTA_MANUAL', 'CONCILIACION', 'TRASPASO', 'RESOLUCION_MANUAL']),
        campoFaltante: opcion(campoFaltante, 'campoFaltante', ['placa', 'responsable']),
        severidad: opcion(severidad, 'severidad', ['ALTA', 'MEDIA', 'BAJA']),
        estadoRevision: opcion(estadoRevision, 'estadoRevision', ['ABIERTA', 'RESUELTA']),
      },
    );
  }

  @Get('conflictos/:id')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  conflicto(@Param('id') id: string) { return this.conciliacion.conflicto(id); }

  @Post('conflictos/:id/resolver')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  resolver(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.resolverConflictos.resolver(id, resolverDto(cuerpoConActor(cuerpo, usuario)));
  }
}
