import { describe, expect, it } from "vitest";
import { detectProofType } from "../files";
import { NAME_POOL, randomNames, randomNumbers, sequentialNumbers, validateNames } from "../labels";
import { formatBRL, parseBRLToCents } from "../money";
import { POD_CATALOG, podImage } from "../pods";
import { existsSync } from "node:fs";
import path from "node:path";
import { rateLimit, resetRateLimits } from "../rate-limit";

describe("casas da rifa", () => {
  it("sequencial vai de 01 a 40", () => {
    const n = sequentialNumbers(40);
    expect(n).toHaveLength(40);
    expect(n[0]).toBe("01");
    expect(n[39]).toBe("40");
  });

  it("números aleatórios são 40, diferentes, de 000 a 999", () => {
    const n = randomNumbers(40);
    expect(n).toHaveLength(40);
    expect(new Set(n).size).toBe(40);
    expect(n.every((x) => /^\d{3}$/.test(x))).toBe(true);
  });

  it("nomes aleatórios são 40 e não repetem", () => {
    const n = randomNames(40);
    expect(n).toHaveLength(40);
    expect(new Set(n).size).toBe(40);
  });

  it("lista de nomes exige exatamente 40, sem repetir", () => {
    const ok = Array.from({ length: 40 }, (_, i) => `Nome ${i}`).join("\n");
    expect(validateNames(ok, 40)).toMatchObject({ ok: true });
    expect(validateNames("Ana\nBia", 40)).toMatchObject({ ok: false });
    const dup = Array.from({ length: 39 }, (_, i) => `Nome ${i}`).concat("nome 0").join("\n");
    expect(validateNames(dup, 40)).toMatchObject({ ok: false, error: expect.stringContaining("mais de uma vez") });
  });

  it("respeita a quantidade de casas escolhida pela admin", () => {
    expect(sequentialNumbers(2)).toEqual(["01", "02"]);
    expect(sequentialNumbers(5)).toEqual(["01", "02", "03", "04", "05"]);
    const cem = sequentialNumbers(100);
    expect(cem).toHaveLength(100);
    expect(cem[0]).toBe("001");
    expect(cem[99]).toBe("100");
    expect(new Set(randomNumbers(100)).size).toBe(100);
    expect(randomNames(10)).toHaveLength(10);
    expect(validateNames("Ana\nBia", 2)).toMatchObject({ ok: true, names: ["Ana", "Bia"] });
    expect(validateNames("Ana\nBia\nCaio", 2)).toMatchObject({ ok: false });
  });

  it("não inventa nomes além da lista padrão", () => {
    expect(() => randomNames(NAME_POOL.length + 1)).toThrow();
  });
});

describe("dinheiro", () => {
  it("formata em reais", () => {
    expect(formatBRL(1050)).toBe("R$ 10,50");
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
  });

  it("entende os jeitos comuns de digitar valores", () => {
    expect(parseBRLToCents("10")).toBe(1000);
    expect(parseBRLToCents("10,5")).toBe(1050);
    expect(parseBRLToCents("R$ 1.234,56")).toBe(123456);
    expect(parseBRLToCents("12.50")).toBe(1250);
    expect(parseBRLToCents("abc")).toBeNull();
    expect(parseBRLToCents("-5")).toBeNull();
  });
});

describe("comprovante", () => {
  it("aceita JPG, PNG, WEBP e PDF pelo conteúdo", () => {
    expect(detectProofType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(detectProofType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe("image/png");
    expect(detectProofType(new TextEncoder().encode("RIFF1234WEBPVP8 "))?.mime).toBe("image/webp");
    expect(detectProofType(new TextEncoder().encode("%PDF-1.7"))?.mime).toBe("application/pdf");
  });

  it("recusa HTML, SVG e scripts mesmo com nome de imagem", () => {
    expect(detectProofType(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(detectProofType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectProofType(new TextEncoder().encode("MZ\x90\x00"))).toBeNull();
  });
});

describe("limite de tentativas", () => {
  it("bloqueia depois do limite e libera após a janela", () => {
    resetRateLimits();
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000, t).ok).toBe(true);
    expect(rateLimit("k", 3, 60_000, t).ok).toBe(false);
    expect(rateLimit("k", 3, 60_000, t + 60_001).ok).toBe(true);
  });
});

describe("senha da admin", () => {
  it("hash do script da admin é aceito pelo login do app", async () => {
    const { hashPassword: scriptHash } = await import("../../../scripts/hash-password.mjs");
    const { verifyPassword } = await import("../../server/password");
    const hash = await scriptHash("SenhaForte#123");
    expect(await verifyPassword("SenhaForte#123", hash)).toBe(true);
    expect(await verifyPassword("errada", hash)).toBe(false);
  });
});

describe("catálogo de pods", () => {
  it("toda foto do catálogo existe em public/pods e os ids não repetem", () => {
    expect(new Set(POD_CATALOG.map((p) => p.id)).size).toBe(POD_CATALOG.length);
    for (const pod of POD_CATALOG) expect(existsSync(path.join(process.cwd(), "public", podImage(pod)))).toBe(true);
  });
});
