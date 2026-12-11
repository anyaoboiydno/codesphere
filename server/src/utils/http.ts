/** Допоміжні засоби HTTP-шару: клас помилки, обгортка async-обробників, розбір id. */
import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Помилка з HTTP-статусом: перехоплюється централізованим обробником помилок. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

export function parseId(value: unknown, label = 'ідентифікатор'): number {
  const parsed = typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `Некоректний ${label}`);
  }
  return parsed;
}
