// Cria a conta da admin, ou promove uma conta existente a admin e troca a senha.
// Uso: npm run admin -- email@exemplo.com "Nome da Admin" 13999999999
// A senha é pedida no terminal (não fica no histórico de comandos).
import { createInterface } from "node:readline/promises";
import pg from "pg";
import { hashPassword } from "./hash-password.mjs";

try {
  process.loadEnvFile(".env.local");
} catch {}

const [email, name = "Administradora", phone = "00000000000"] = process.argv.slice(2);
if (!email || !email.includes("@")) {
  console.error('Uso: npm run admin -- email@exemplo.com "Nome" 13999999999');
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question("Senha da admin (mín. 10 caracteres): ");
  rl.close();
}
if (password.length < 10) {
  console.error("Senha muito curta: use pelo menos 10 caracteres.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const res = await client.query(
  `insert into users (name, nickname, email, phone, whatsapp, password_hash, role)
   values ($1, 'Admin', $2, $3, $3, $4, 'ADMIN')
   on conflict (email) do update set role = 'ADMIN', password_hash = excluded.password_hash
   returning id`,
  [name, email.trim().toLowerCase(), phone.replace(/\D/g, ""), await hashPassword(password)],
);
// Derruba sessões antigas dessa conta
await client.query("delete from sessions where user_id = $1", [res.rows[0].id]);
await client.end();
console.log(`Admin pronta: ${email}`);
