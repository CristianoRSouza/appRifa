// Aplica as migrações do banco (usado na inicialização do container de produção).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
await client.end();
console.log("Banco atualizado.");
