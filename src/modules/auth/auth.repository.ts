import type { Queryable } from "../../config/db";
import type { UserRole } from "../../types/express";

export interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export type PublicUser = Omit<UserRow, "password">;

const PUBLIC_COLUMNS = "id, name, email, role, created_at, updated_at";

export const authRepository = {
  async findByEmail(db: Queryable, email: string): Promise<UserRow | null> {
    const { rows } = await db.query<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
    return rows[0] ?? null;
  },

  async create(
    db: Queryable,
    data: { name: string; email: string; password: string; role: UserRole },
  ): Promise<PublicUser> {
    const { rows } = await db.query<PublicUser>(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${PUBLIC_COLUMNS}`,
      [data.name, data.email, data.password, data.role],
    );
    return rows[0] as PublicUser;
  },
};
