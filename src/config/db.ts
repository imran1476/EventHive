import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { env } from "./env";

const isLocal = /@(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.DATABASE_URL);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
  // Keep the pool small on serverless platforms (one pool per lambda instance).
  max: env.IS_SERVERLESS ? 3 : 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

/** Anything that can run a parameterized query: the Pool or a transaction client. */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[]; rowCount: number | null }>;
}

/** Runs `fn` inside BEGIN / COMMIT and rolls back automatically on any error. */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore rollback failure, original error is more useful */
    }
    throw error;
  } finally {
    client.release();
  }
}
