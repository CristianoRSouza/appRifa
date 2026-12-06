import { describe, expect, it } from "vitest";
import { proofMessage, whatsappDigits, whatsappLink } from "../whatsapp";

describe("link do WhatsApp", () => {
  it("aceita o número com +55, espaços e hífen", () => {
    expect(whatsappDigits("+55 41 9633-2747")).toBe("554196332747");
    expect(whatsappDigits("(41) 99633-2747")).toBe("5541996332747");
    expect(whatsappDigits("123")).toBeNull();
  });

  it("monta o link com a mensagem pronta", () => {
    const msg = proofMessage({ raffleTitle: "Rifa de Natal", labels: ["07", "13"], total: "R$ 20,00", nickname: "Carlão", name: "Carlos Souza", code: "AC009C1A" });
    const link = whatsappLink("+55 41 9633-2747", msg)!;
    expect(link.startsWith("https://wa.me/554196332747?text=")).toBe(true);
    const text = decodeURIComponent(link.split("?text=")[1]);
    expect(text).toContain("Rifa de Natal");
    expect(text).toContain("07, 13");
    expect(text).toContain("R$ 20,00");
    expect(text).toContain("Carlão");
  });

  it("sem número válido não gera link", () => {
    expect(whatsappLink("", "oi")).toBeNull();
  });
});
