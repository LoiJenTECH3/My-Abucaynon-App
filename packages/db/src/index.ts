import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

import * as schema from "./schema";

export * from "./schema";
export { schema };

export type Database = NodePgDatabase<typeof schema>;
/** A Drizzle transaction handle, for helpers that must run inside `db.transaction(...)`. */
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * node-postgres against Neon's pooled URL: a long-running Express API, and it
 * supports interactive transactions (the HTTP driver does not).
 */
export function createDb(connectionString: string, max = 10) {
  const pool = new pg.Pool({ connectionString, max });
  const db = drizzle({ client: pool, schema });
  return { db, pool };
}
