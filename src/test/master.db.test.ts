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
  setClientAdmin,
  setPersonRole,
  tempPassword,
} from "@/server/master";
import { attachClient, ensureInviteCode, findAdminByInvite, findSelectableAdmin, listSelectableAdmins, shortName } from "@/server/invites";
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
    expect(row.mustChangePassword).toBe(true); // senha provisória: troca no primeiro acesso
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
    const cliente = await person();
    await db.update(users).set({ adminId: user }).where(eq(users.id, cliente));
    expect((await userRow(user)).inviteCode).toBeTruthy(); // ao virar admin, ganha link de convite
    await setPersonRole(master, user, "USER");
    expect((await userRow(user)).role).toBe("USER");
    expect((await userRow(user)).inviteCode).toBeNull(); // o link dela para de funcionar
    const [r] = await db.select().from(raffles).where(eq(raffles.id, raffleId));
    expect(r.ownerId).toBe(master);
    expect((await userRow(cliente)).adminId).toBe(master); // os clientes dela passam para a master
  });

  it("redefinir senha: a antiga para de funcionar, a nova funciona e a pessoa é desconectada", async () => {
    const master = await person("MASTER");
    const user = await person("USER", "senha-antiga-123");
    await openSession(user);
    const nova = await resetPersonPassword(master, user);
    const row = await userRow(user);
    expect(await verifyPassword("senha-antiga-123", row.passwordHash)).toBe(false);
    expect(await verifyPassword(nova, row.passwordHash)).toBe(true);
    expect(row.mustChangePassword).toBe(true);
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
    await db.update(users).set({ mustChangePassword: true }).where(eq(users.id, user));
    await changeOwnPassword(user, "senha-antiga-123", "nova-senha-456");
    expect((await userRow(user)).mustChangePassword).toBe(false); // trocou: não pede mais
    expect(await verifyPassword("nova-senha-456", (await userRow(user)).passwordHash)).toBe(true);
    expect(await sessionsOf(user)).toBe(0);
  });
});

describe("link de convite", () => {
  it("cada admin tem um código; o código leva até ela; código inventado não leva a ninguém", async () => {
    const ana = await person("ADMIN");
    const code = await ensureInviteCode(ana);
    expect(code).toMatch(/^[a-z0-9]{8}$/);
    expect(await ensureInviteCode(ana)).toBe(code); // estável
    expect((await findAdminByInvite(code))?.id).toBe(ana);
    expect(await findAdminByInvite("naoexiste")).toBeNull();
    expect(await findAdminByInvite("../../x")).toBeNull();
  });

  it("jogador sem admin vira cliente pelo convite; quem já tem admin não muda sozinho", async () => {
    const ana = await person("ADMIN");
    const bia = await person("ADMIN");
    const jogador = await person();
    await attachClient(jogador, ana);
    expect((await userRow(jogador)).adminId).toBe(ana);
    await attachClient(jogador, bia); // abrir o link de outra admin não troca
    expect((await userRow(jogador)).adminId).toBe(ana);
  });

  it("a master muda a admin de um cliente; admin não vira cliente", async () => {
    const master = await person("MASTER");
    const ana = await person("ADMIN");
    const bia = await person("ADMIN");
    const jogador = await person();
    await setClientAdmin(master, jogador, bia);
    expect((await userRow(jogador)).adminId).toBe(bia);
    await expect(setClientAdmin(master, ana, bia)).rejects.toThrow(/Só jogadores/);
    await expect(setClientAdmin(master, jogador, jogador)).rejects.toThrow(/admin válida/);
  });
});

describe("select de admin no cadastro", () => {
  it("lista só admins ativas: a master e as bloqueadas não aparecem", async () => {
    const master = await person("MASTER");
    const ana = await person("ADMIN");
    const bloqueada = await person("ADMIN");
    await db.update(users).set({ blocked: true }).where(eq(users.id, bloqueada));
    await person(); // jogador
    expect((await listSelectableAdmins()).map((a) => a.id)).toEqual([ana]);
    expect((await findSelectableAdmin(ana))?.id).toBe(ana);
    expect(await findSelectableAdmin(master)).toBeNull(); // mandar o id da master à mão não funciona
    expect(await findSelectableAdmin(bloqueada)).toBeNull();
    expect(await findSelectableAdmin("qualquer-coisa")).toBeNull();
  });

  it("no select aparece só o primeiro nome e 4 letras do segundo", async () => {
    expect(shortName("Cristiano Rodrigues Souza")).toBe("Cristiano Rodr.");
    expect(shortName("Beatriz Lima")).toBe("Beatriz Lima");
    expect(shortName("  Ana   de Souza ")).toBe("Ana de");
    expect(shortName("Manuela")).toBe("Manuela");
    await person("ADMIN");
    expect((await listSelectableAdmins())[0].name).toMatch(/^Pessoa \d+$/);
  });
});
