/** Перетворення записів БД у відповіді API. */
import type { Role } from '@prisma/client';

export interface UserRecord {
  id: number;
  email: string;
  name: string;
  role: Role;
  blocked: boolean;
  createdAt: Date;
}

export function toPublicUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    blocked: user.blocked,
    createdAt: user.createdAt,
  };
}
