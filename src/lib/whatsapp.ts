/** Só os dígitos, com o código do Brasil (55) quando o número vier sem ele. */
export function whatsappDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}

/** Link que abre a conversa no WhatsApp (app no celular, WhatsApp Web no computador) com a mensagem pronta. */
export function whatsappLink(phone: string, message: string): string | null {
  const digits = whatsappDigits(phone);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}

export function proofMessage(o: { raffleTitle: string; labels: string[]; total: string; nickname: string; name: string; code: string }) {
  return [
    `Olá! Segue o comprovante da rifa *${o.raffleTitle}*.`,
    `Casas: ${o.labels.join(", ")}`,
    `Valor: ${o.total}`,
    `Nome: ${o.name} (${o.nickname})`,
    `Código da escolha: ${o.code}`,
  ].join("\n");
}
