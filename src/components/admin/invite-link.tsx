"use client";

import { useState } from "react";
import { WhatsAppIcon } from "../whatsapp-button";

export function InviteLink({ url, clients }: { url: string; clients: number }) {
  const [copied, setCopied] = useState(false);
  const share = `https://wa.me/?text=${encodeURIComponent(`Participe das minhas rifas! Cadastre-se por este link: ${url}`)}`;
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-bold">Meu link de convite</h2>
      <p className="text-sm text-muted">
        Mande este link para os seus clientes. Quem se cadastra por ele vê <strong className="text-ink">só as suas rifas</strong>, e os
        clientes das outras admins não veem as suas.
      </p>
      <code className="block select-all break-all rounded-lg bg-black/40 px-3 py-2.5 font-mono text-sm text-gold">{url}</code>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn-ghost flex-1 py-2"
          onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
        >
          {copied ? "Link copiado" : "Copiar link"}
        </button>
        <a href={share} target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] py-2 font-semibold text-black">
          <WhatsAppIcon className="h-5 w-5" /> Compartilhar
        </a>
      </div>
      <p className="text-xs text-muted">{clients === 1 ? "1 cliente cadastrado" : `${clients} clientes cadastrados`} pelo seu link.</p>
    </div>
  );
}
