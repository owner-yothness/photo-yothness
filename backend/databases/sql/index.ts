import "dotenv/config";
import postgres, { type Sql } from "postgres";

let client: Sql | undefined;

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDatabase<TTypes extends Record<string, unknown> = {}>(): Sql<TTypes> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!client) {
    client = postgres(connectionString, {
      max: process.env.VERCEL ? 1 : 10,
      connect_timeout: 10,
      idle_timeout: 20,
      prepare: false,
      ssl: process.env.NODE_ENV === "production" || process.env.VERCEL ? "require" : false
    });
  }

  return client as Sql<TTypes>;
}
