import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, raffles, squares, users } from "@/db/schema";
import { sequentialNumbers } from "@/lib/labels";
import {
  attachProof,
  getOrderForUser,
  setAdminWhatsapp,
  setRaffleOwner,
  cancelOrder,
  createOrder,
  createRaffle,
  drawRaffle,
  getProofForViewer,
  getRaffleForPlayer,
  reviewOrder,
  RuleError,
  setRafflePrice,
  setRafflePrizePod,
  stepRafflePrice,
} from "@/server/raffles";

let n = 0;
async function newUser(role: "USER" | "ADMIN" = "USER") {
  const [u] = await db
    .insert(users)
    .values({ name: `Pessoa ${++n}`, nickname: `Apelido${n}`, email: `p${n}-${Date.now()}@t.com`, phone: "13999990000", passwordHash: "x", role })
    .returning({ id: users.id, role: users.role });
  return u;
}

async function newRaffle(priceCents = 1000, ownerId?: string, labels = sequentialNumbers(40)) {
  const dona = ownerId ?? (await newUser("ADMIN")).id;
  const id = await createRaffle({
    ownerId: dona,
    title: "Teste",
    description: "",
    mode: "NUMBERS",
    priceCents,
    prizeType: "MONEY",
    prizeDescription: "",
    prizeValueCents: 50000,
    prizePod: null,
    drawDate: null,
    labels,
  });
  const sq = await db.select().from(squares).where(eq(squares.raffleId, id)).orderBy(squares.position);
  return { id, sq };
}

beforeEach(async () => {
  await db.execute(sql`truncate users, raffles, orders, squares, sessions cascade`);
});

afterAll(async () => {
  await db.$client.end();
});

describe("reserva", () => {
  it("cria a rifa com 40 casas", async () => {
    const { id, sq } = await newRaffle();
    expect(sq).toHaveLength(40);
    const [r] = await db.select().from(raffles).where(eq(raffles.id, id));
    expect(r.squareCount).toBe(40);
  });

  it("cria rifas com a quantidade de casas que a admin escolher", async () => {
    for (const n of [2, 5, 10, 20, 50, 100]) {
      const { id, sq } = await newRaffle(1000, undefined, sequentialNumbers(n));
      expect(sq).toHaveLength(n);
      const [r] = await db.select().from(raffles).where(eq(raffles.id, id));
      expect(r.squareCount).toBe(n);
    }
  });

  it("recusa rifa com menos de 2 ou mais de 100 casas", async () => {
    await expect(newRaffle(1000, undefined, ["01"])).rejects.toThrow(/de 2 a 100/);
    await expect(newRaffle(1000, undefined, sequentialNumbers(101))).rejects.toThrow(/de 2 a 100/);
  });

  it("rifa de 2 casas: vende as duas e sorteia", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle(1000, undefined, sequentialNumbers(2));
    const orderId = await createOrder(u.id, id, [sq[0].id, sq[1].id]);
    await reviewOrder(orderId, true, "");
    expect(["01", "02"]).toContain(await drawRaffle(id));
  });

  it("trava o valor e soma o total", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle(1500);
    const orderId = await createOrder(u.id, id, [sq[0].id, sq[1].id]);
    await setRafflePrice(id, 3000); // admin muda o valor depois
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(o.unitPriceCents).toBe(1500);
    expect(o.totalCents).toBe(3000);
  });

  it("duas pessoas ao mesmo tempo na mesma casa: só uma consegue", async () => {
    const a = await newUser();
    const b = await newUser();
    const { id, sq } = await newRaffle();
    const results = await Promise.allSettled([createOrder(a.id, id, [sq[5].id]), createOrder(b.id, id, [sq[5].id])]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(RuleError);
    expect(await db.select().from(orders)).toHaveLength(1); // a reserva perdedora foi desfeita
  });

  it("não reserva casa de outra rifa nem casa ocupada", async () => {
    const u = await newUser();
    const r1 = await newRaffle();
    const r2 = await newRaffle();
    await expect(createOrder(u.id, r1.id, [r2.sq[0].id])).rejects.toBeInstanceOf(RuleError);
  });

  it("limita reservas abertas por pessoa", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    const r2 = await newRaffle();
    await createOrder(u.id, id, [sq[0].id]);
    await createOrder(u.id, id, [sq[1].id]);
    await createOrder(u.id, r2.id, [r2.sq[0].id]);
    await expect(createOrder(u.id, r2.id, [r2.sq[1].id])).rejects.toThrow(/esperando a confirmação/);
  });

  it("limita casas esperando a admin por pessoa em cada rifa (anti-robô)", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    await createOrder(u.id, id, [sq[0].id, sq[1].id, sq[2].id]);
    await expect(createOrder(u.id, id, [sq[3].id, sq[4].id, sq[5].id])).rejects.toThrow(/até 5 casas/);
    await createOrder(u.id, id, [sq[3].id, sq[4].id]); // completa as 5
    const view = await getRaffleForPlayer(id, null);
    expect(view!.squares.filter((s) => s.status === "PENDING")).toHaveLength(5);
  });

  it("não vende com a rifa encerrada", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    await db.update(raffles).set({ status: "CLOSED" }).where(eq(raffles.id, id));
    await expect(createOrder(u.id, id, [sq[0].id])).rejects.toThrow(/encerradas/);
  });

  it("a escolha fica aguardando a admin, sem prazo para expirar", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    const orderId = await createOrder(u.id, id, [sq[0].id]);
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(o.status).toBe("UNDER_REVIEW");
    const view = await getRaffleForPlayer(id, u.id);
    expect(view!.squares[0]).toMatchObject({ status: "PENDING", mine: true, owner: null });
  });

  it("cancelar libera as casas", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    const orderId = await createOrder(u.id, id, [sq[0].id]);
    await cancelOrder(u.id, orderId);
    const view = await getRaffleForPlayer(id, null);
    expect(view!.squares[0].status).toBe("AVAILABLE");
  });
});

describe("confirmação da admin", () => {
  it("outra pessoa não consegue anexar nem ver o comprovante", async () => {
    const dono = await newUser();
    const intruso = await newUser();
    const admin = await newUser("ADMIN");
    const { id, sq } = await newRaffle();
    const orderId = await createOrder(dono.id, id, [sq[0].id]);
    await expect(attachProof(intruso.id, orderId, { name: "x.jpg", mime: "image/jpeg" })).rejects.toThrow(/não encontrada/);
    await attachProof(dono.id, orderId, { name: "x.jpg", mime: "image/jpeg" });
    expect(await getProofForViewer(orderId, intruso)).toBeNull();
    expect(await getProofForViewer(orderId, dono)).not.toBeNull();
    expect(await getProofForViewer(orderId, admin)).not.toBeNull();
  });

  it("confirmar vincula a casa ao jogador e mostra só o apelido; recusar libera", async () => {
    const u = await newUser();
    const outro = await newUser();
    const { id, sq } = await newRaffle();
    const o1 = await createOrder(u.id, id, [sq[0].id]);
    const o2 = await createOrder(u.id, id, [sq[1].id]);
    await reviewOrder(o1, true, "");
    await reviewOrder(o2, false, "não pagou");
    const [dono] = await db.select().from(users).where(eq(users.id, u.id));
    const view = await getRaffleForPlayer(id, outro.id);
    expect(view!.squares[0]).toMatchObject({ status: "PAID", mine: false, owner: dono.nickname });
    expect(view!.squares[1]).toMatchObject({ status: "AVAILABLE", owner: null });
    // Nada de nome completo, telefone ou e-mail na cartela pública
    const publico = JSON.stringify(view);
    expect(publico).not.toContain(dono.name);
    expect(publico).not.toContain(dono.email);
    expect(publico).not.toContain(dono.phone);
    await expect(reviewOrder(o1, false, "")).rejects.toThrow(/já foi resolvida/);
    await expect(cancelOrder(u.id, o1)).rejects.toThrow(/antes da admin confirmar/);
  });
});

describe("WhatsApp de cada admin", () => {
  it("o comprovante vai para o WhatsApp da admin dona da rifa, e muda se trocar a responsável", async () => {
    const ana = await newUser("ADMIN");
    const bia = await newUser("ADMIN");
    await setAdminWhatsapp(ana.id, "+55 41 9633-2747");
    await setAdminWhatsapp(bia.id, "+55 13 98888-1111");
    const jogador = await newUser();
    const rAna = await newRaffle(1000, ana.id);
    const rBia = await newRaffle(1000, bia.id);
    const o1 = await createOrder(jogador.id, rAna.id, [rAna.sq[0].id]);
    const o2 = await createOrder(jogador.id, rBia.id, [rBia.sq[0].id]);
    expect((await getOrderForUser(o1, jogador.id))!.ownerWhatsapp).toBe("+55 41 9633-2747");
    expect((await getOrderForUser(o2, jogador.id))!.ownerWhatsapp).toBe("+55 13 98888-1111");
    await setRaffleOwner(rAna.id, bia.id);
    expect((await getOrderForUser(o1, jogador.id))!.ownerWhatsapp).toBe("+55 13 98888-1111");
  });

  it("jogador comum não vira responsável nem tem WhatsApp de admin", async () => {
    const jogador = await newUser();
    const { id } = await newRaffle();
    await expect(setRaffleOwner(id, jogador.id)).rejects.toThrow(/admin válida/);
    await setAdminWhatsapp(jogador.id, "+55 11 90000-0000");
    const [u] = await db.select().from(users).where(eq(users.id, jogador.id));
    expect(u.whatsapp).toBe("");
  });
});

describe("valor e sorteio", () => {
  it("+ e − respeitam os limites", async () => {
    const { id } = await newRaffle(100);
    await expect(stepRafflePrice(id, -100)).rejects.toBeInstanceOf(RuleError);
    await stepRafflePrice(id, 100);
    const [r] = await db.select().from(raffles).where(eq(raffles.id, id));
    expect(r.priceCents).toBe(200);
  });

  it("sorteia só entre casas confirmadas e não sorteia duas vezes", async () => {
    const u = await newUser();
    const { id, sq } = await newRaffle();
    await expect(drawRaffle(id)).rejects.toThrow(/Nenhuma casa/);
    const o = await createOrder(u.id, id, [sq[7].id]);
    await expect(drawRaffle(id)).rejects.toThrow(/esperando sua confirmação/);
    await reviewOrder(o, true, "");
    expect(await drawRaffle(id)).toBe(sq[7].label);
    await expect(drawRaffle(id)).rejects.toThrow(/já foi sorteada/);
    await expect(createOrder(u.id, id, [sq[8].id])).rejects.toThrow(/encerradas/);
  });
});

describe("foto do pod", () => {
  async function podRaffle(prizePod: string | null) {
    const dona = (await newUser("ADMIN")).id;
    return createRaffle({
      ownerId: dona,
      title: "Pod",
      description: "",
      mode: "NUMBERS",
      priceCents: 1000,
      prizeType: "POD",
      prizeDescription: "Ignite V80 – Arctic Gum",
      prizeValueCents: null,
      prizePod,
      drawDate: null,
      labels: sequentialNumbers(10),
    });
  }

  it("guarda o pod do catálogo e mostra para o jogador", async () => {
    const id = await podRaffle("ignite-v80-arctic-gum");
    const data = await getRaffleForPlayer(id, null);
    expect(data?.raffle.prizePod).toBe("ignite-v80-arctic-gum");
  });

  it("recusa pod que não está no catálogo (nada de caminho inventado)", async () => {
    await expect(podRaffle("../../etc/passwd")).rejects.toThrow(/inválido/);
  });

  it("troca a foto, atualiza a descrição e trava depois do sorteio", async () => {
    const u = await newUser();
    const id = await podRaffle(null);
    await setRafflePrizePod(id, "elfbar-bc15k-mango-magic");
    let [r] = await db.select().from(raffles).where(eq(raffles.id, id));
    expect(r.prizePod).toBe("elfbar-bc15k-mango-magic");
    expect(r.prizeDescription).toBe("Elf Bar BC15K – Mango Magic");
    await setRafflePrizePod(id, null);
    [r] = await db.select().from(raffles).where(eq(raffles.id, id));
    expect(r.prizePod).toBeNull();

    const sq = await db.select().from(squares).where(eq(squares.raffleId, id));
    const o = await createOrder(u.id, id, [sq[0].id]);
    await reviewOrder(o, true, "");
    await drawRaffle(id);
    await expect(setRafflePrizePod(id, "ignite-v55-icy-mint")).rejects.toThrow(/não foi sorteada/);
  });

  it("rifa de dinheiro não aceita foto de pod", async () => {
    const { id } = await newRaffle();
    await expect(setRafflePrizePod(id, "ignite-v55-icy-mint")).rejects.toThrow(/rifa de Pod/);
  });
});
