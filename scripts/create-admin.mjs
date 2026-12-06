// Cria a conta de admin (ou master), ou promove uma conta existente e troca a senha.
// Uso:   npm run admin -- email@exemplo.com "Nome Completo" 41999999999
// Master: npm run admin -- email@exemplo.com "Nome Completo" 41999999999 --master
// A senha é pedida no terminal (não fica no histórico de comandos) ou vem de ADMIN_PASSWORD.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import pg from "pg";
import { hashPassword } from "./hash-password.mjs";

try {
  process.loadEnvFile(".env.local"); // não sobrescreve variáveis já definidas (ex.: --env-file=.env.railway)
} catch {}

const args = process.argv.slice(2);
const role = args.includes("--master") ? "MASTER" : "ADMIN";
const [email, name = "Administradora", phone = "00000000000"] = args.filter((a) => !a.startsWith("--"));
if (!email || !email.includes("@")) {
  console.error('Uso: npm run admin -- email@exemplo.com "Nome" 41999999999 [--master]');
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question(`Senha da conta ${role === "MASTER" ? "master" : "admin"} (mín. 10 caracteres): `);
  rl.close();
}
if (password.length < 10) {
  console.error("Senha muito curta: use pelo menos 10 caracteres.");
  process.exit(1);
}

const digits = phone.replace(/\D/g, "");
// Código do link de convite (/c/<código>) que a admin manda para os clientes
const inviteCode = () => Array.from(randomBytes(8), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
const nickname = name.trim().split(/\s+/)[0].slice(0, 20) || "Admin";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const res = await client.query(
  `insert into users (name, nickname, email, phone, whatsapp, password_hash, role, invite_code)
   values ($1, $2, $3, $4, $4, $5, $6, $7)
   on conflict (email) do update set role = excluded.role, password_hash = excluded.password_hash, blocked = false,
     admin_id = null, invite_code = coalesce(users.invite_code, excluded.invite_code)
   returning id`,
  [name.trim().replace(/\s+/g, " "), nickname, email.trim().toLowerCase(), digits, await hashPassword(password), role, inviteCode()],
);
// Derruba sessões antigas dessa conta
await client.query("delete from sessions where user_id = $1", [res.rows[0].id]);
await client.end();
const host = new URL(process.env.DATABASE_URL).host;
console.log(`${role === "MASTER" ? "Master" : "Admin"} pronta: ${email} (banco: ${host})`);
