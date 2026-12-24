import "dotenv/config";
import postgres, { type Sql } from "postgres";


const connectionString = process.env.DATABASE_URL;
let client: Sql | undefined;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured.");
}



export function getDatabase<TTypes extends Record<string, unknown> = {}>(): Sql<TTypes> {

  if (!client) {
    client = postgres(connectionString!, {
      max: process.env.VERCEL ? 1 : 10,
      connect_timeout: 10,
      idle_timeout: 20,
      prepare: false,
      ssl: "require"//"production" || process.env.VERCEL ? "require" : false
    });
  }

  return client as Sql<TTypes>;
}
