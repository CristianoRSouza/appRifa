import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

// Recria o banco rifa_test do zero e aplica as migrações antes dos testes
export default async function setup() {
  const admin = new Client({ connectionString: "postgres://rifa:rifa_dev_senha@localhost:5434/rifa" });
  await admin.connect();
  await admin.query("drop database if exists rifa_test with (force)");
  await admin.query("create database rifa_test");
  await admin.end();

  const client = new Client({ connectionString: "postgres://rifa:rifa_dev_senha@localhost:5434/rifa_test" });
  await client.connect();
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  await client.end();
}
