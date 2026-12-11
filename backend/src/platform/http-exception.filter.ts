import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { correlationContext } from './correlation.middleware';
import { contextoLogHttp } from './http-log-context';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    const statusCode = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;
    const data = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {};
    const code = typeof data.code === 'string' ? data.code : typeof data.codigo === 'string' ? data.codigo : this.defaultCode(statusCode);
    const message = typeof data.message === 'string' ? data.message : exception instanceof HttpException ? exception.message : 'Error interno del servidor';
    const { code: _code, codigo: _codigo, message: _message, statusCode: _statusCode, ...details } = data;
    const correlationId = correlationContext.getStore()?.id ?? (typeof request.headers['x-correlation-id'] === 'string' && /^[\w-]{1,128}$/.test(request.headers['x-correlation-id'])
      ? request.headers['x-correlation-id'] : randomUUID());
    response.setHeader('x-correlation-id', correlationId);
    this.logger.error(JSON.stringify({
      event: 'http_error', correlationId, statusCode, code,
      route: request.route?.path ?? 'unmatched',
      ...contextoLogHttp(request),
    }));
    response.status(statusCode).json({ statusCode, code, message, details, correlationId });
  }

  private defaultCode(status: number): string {
    return ({ 400: 'SOLICITUD_INVALIDA', 401: 'NO_AUTENTICADO', 403: 'SIN_PERMISO', 404: 'NO_ENCONTRADO', 409: 'CONFLICTO', 422: 'DATOS_NO_PROCESABLES', 500: 'ERROR_INTERNO' } as Record<number, string>)[status] ?? 'ERROR_HTTP';
  }
}
