import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { contextoLogHttp } from './http-log-context';

export const correlationContext = new AsyncLocalStorage<{ id: string }>();

@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(request: Request, response: Response, next: NextFunction): void {
    const header = request.headers['x-correlation-id'];
    const id = typeof header === 'string' && /^[\w-]{1,128}$/.test(header) ? header : randomUUID();
    response.setHeader('x-correlation-id', id);
    const started = process.hrtime.bigint();
    response.once('finish', () => {
      this.logger.log(JSON.stringify({
        event: 'http_request', correlationId: id, method: request.method,
        route: request.route?.path ?? 'unmatched', statusCode: response.statusCode,
        durationMs: Number(process.hrtime.bigint() - started) / 1_000_000,
        ...contextoLogHttp(request),
      }));
    });
    correlationContext.run({ id }, next);
  }
}
