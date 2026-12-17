import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 400;

async function retryOnNeonWakeup<T>(fn: () => Promise<T>): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt++;
      const retryable = (err as Record<string, unknown>)?.["neon:retryable"] === true;
      if (!retryable || attempt >= MAX_ATTEMPTS) throw err;
      await new Promise((r) => setTimeout(r, BASE_DELAY_MS * attempt));
    }
  }
}

const sqlBase = neon(process.env.DATABASE_URL);

// Proxy wraps every query with automatic retry on Neon cold-start errors.
const sql = new Proxy(sqlBase, {
  apply(target, thisArg, args: Parameters<typeof sqlBase>) {
    return retryOnNeonWakeup(() => Reflect.apply(target, thisArg, args) as Promise<unknown>);
  },
}) as typeof sqlBase;

export const db = drizzle(sql, { schema });

export async function checkDbConnection() {
  const rows = await sql`select now()`;
  return rows[0].now;
}

export default db;
