import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

if (!process.env.PGDATABASE) throw new Error("Set PGDATABASE before starting BatMart.");
export const client = postgres({ max: 8 });
export const db = drizzle(client);
