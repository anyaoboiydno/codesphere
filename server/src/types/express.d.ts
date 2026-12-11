import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
        name: string;
        role: Role;
        /** Ідентифікатор сесії (jti у JWT) */
        sessionId: string;
      };
    }
  }
}

export {};
