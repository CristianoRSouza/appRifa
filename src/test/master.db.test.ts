import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { raffles, sessions, users } from "@/db/schema";
import { sequentialNumbers } from "@/lib/labels";
import {
  changeOwnPassword,
  createAdminAccount,
  listPeople,
  resetPersonPassword,
  setPersonBlocked,
  setPersonRole,
  tempPassword,
} from "@/server/master";
import { hashPassword, verifyPassword } from "@/server/password";
import { createRaffle } from "@/server/raffles";

let n = 0;
async function person(role: "USER" | "ADMIN" | "MASTER" = "USER", password = "senha-antiga-123") {
  const [u] = await db
    .insert(users)
    .values({ name: `Pessoa ${++n}`, nickname: `Ap${n}`, email: `m${n}-${Date.now()}@t.com`, phone: "41999990000", passwordHash: await hashPassword(password), role })
    .returning({ id: users.id });
  return u.id;
}

async function openSession(userId: string) {
  await db.insert(sessions).values({ id: `s-${userId}-${Math.random()}`, userId, expiresAt: new Date(Date.now() + 86_400_000) });
}

const sessionsOf = async (userId: string) => (await db.select().from(sessions).where(eq(sessions.userId, userId))).length;
const userRow = async (id: string) => (await db.select().from(users).where(eq(users.id, id)))[0];

beforeEach(async () => {
  await db.execute(sql`truncate users, raffles, orders, squares, sessions cascade`);
});

afterAll(async () => {
  await db.$client.end();
});

describe("área master", () => {
  it("senha provisória: 12 caracteres, sem letras que confundem, e diferente a cada vez", () => {
    const a = tempPassword();
    expect(a).toHaveLength(12);
    expect(a).not.toMatch(/[0O1lI]/);
    expect(tempPassword()).not.toBe(a);
  });

  it("cria admin com senha provisória que funciona; e-mail repetido é recusado", async () => {
    const { id, password } = await createAdminAccount({ name: "Ana Souza", email: "ana@t.com", phone: "41988887777" });
    const row = await userRow(id);
    expect(row.role).toBe("ADMIN");
    expect(row.whatsapp).toBe("41988887777");
    expect(row.passwordHash).not.toContain(password); // nunca guarda a senha em texto
    expect(await verifyPassword(password, row.passwordHash)).toBe(true);
    await expect(createAdminAccount({ name: "Outra Pessoa", email: "ana@t.com", phone: "41900000000" })).rejects.toThrow(/Já existe/);
  });

  it("promove e rebaixa; ao rebaixar, as rifas da admin passam para a master", async () => {
    const master = await person("MASTER");
    const user = await person();
    await setPersonRole(master, user, "ADMIN");
    expect((await userRow(user)).role).toBe("ADMIN");

    const raffleId = await createRaffle({
      title: "R", description: "", mode: "NUMBERS", priceCents: 1000, prizeType: "MONEY", prizeDescription: "",
      prizeValueCents: 100, prizePod: null, drawDate: null, ownerId: user, labels: sequentialNumbers(5),
    });
    await setPersonRole(master, user, "USER");
    expect((await userRow(user)).role).toBe("USER");
    const [r] = await db.select().from(raffles).where(eq(raffles.id, raffleId));
    expect(r.ownerId).toBe(master);
  });

  it("redefinir senha: a antiga para de funcionar, a nova funciona e a pessoa é desconectada", async () => {
    const master = await person("MASTER");
    const user = await person("USER", "senha-antiga-123");
    await openSession(user);
    const nova = await resetPersonPassword(master, user);
    const row = await userRow(user);
    expect(await verifyPassword("senha-antiga-123", row.passwordHash)).toBe(false);
    expect(await verifyPassword(nova, row.passwordHash)).toBe(true);
    expect(await sessionsOf(user)).toBe(0);
  });

  it("bloquear desconecta; desbloquear libera", async () => {
    const master = await person("MASTER");
    const user = await person();
    await openSession(user);
    await setPersonBlocked(master, user, true);
    expect((await userRow(user)).blocked).toBe(true);
    expect(await sessionsOf(user)).toBe(0);
    await setPersonBlocked(master, user, false);
    expect((await userRow(user)).blocked).toBe(false);
  });

  it("ninguém mexe numa conta master nem na própria conta por aqui", async () => {
    const master = await person("MASTER");
    const outraMaster = await person("MASTER");
    await expect(setPersonRole(master, outraMaster, "USER")).rejects.toThrow(/master/);
    await expect(resetPersonPassword(master, outraMaster)).rejects.toThrow(/master/);
    await expect(setPersonBlocked(master, outraMaster, true)).rejects.toThrow(/master/);
    await expect(setPersonBlocked(master, master, true)).rejects.toThrow(/própria conta/);
  });

  it("lista e busca por nome, e-mail, apelido ou telefone; % na busca não vira curinga", async () => {
    await createAdminAccount({ name: "Beatriz Lima", email: "bia@t.com", phone: "13988881111" });
    await person();
    expect((await listPeople()).length).toBe(2);
    expect((await listPeople({ search: "beatriz" })).map((p) => p.email)).toEqual(["bia@t.com"]);
    expect((await listPeople({ search: "8888" })).map((p) => p.email)).toEqual(["bia@t.com"]);
    expect((await listPeople({ role: "USER" })).every((p) => p.role === "USER")).toBe(true);
    expect(await listPeople({ search: "%" })).toHaveLength(0);
  });

  it("trocar a própria senha exige a senha atual e encerra as sessões", async () => {
    const user = await person("USER", "senha-antiga-123");
    await openSession(user);
    await expect(changeOwnPassword(user, "errada", "nova-senha-456")).rejects.toThrow(/incorreta/);
    await changeOwnPassword(user, "senha-antiga-123", "nova-senha-456");
    expect(await verifyPassword("nova-senha-456", (await userRow(user)).passwordHash)).toBe(true);
    expect(await sessionsOf(user)).toBe(0);
  });
});
