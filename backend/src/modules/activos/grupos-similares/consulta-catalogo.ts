import { BadRequestException } from '@nestjs/common';
import { enteroPositivo } from '../../../platform/pagination';

export function consultaCatalogo(consulta: Record<string, unknown>, permiteBuscar = false) {
  const campos = permiteBuscar ? ['buscar', 'pagina', 'tamano'] : ['pagina', 'tamano'];
  if (Object.keys(consulta).some((k) => !campos.includes(k)) ||
    (consulta.buscar !== undefined && (typeof consulta.buscar !== 'string' || consulta.buscar.trim().length > 200))) {
    throw new BadRequestException({ codigo: 'FILTROS_CATALOGO_INVALIDOS' });
  }
  const pagina = enteroPositivo(consulta.pagina, 'pagina', 1);
  const tamano = enteroPositivo(consulta.tamano, 'tamano', 25);
  if ((pagina - 1) * tamano > 2_147_483_647) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'pagina' });
  return { pagina, tamano, buscar: (consulta.buscar as string | undefined)?.trim() };
}
