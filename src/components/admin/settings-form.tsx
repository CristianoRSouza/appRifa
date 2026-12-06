"use client";

import { useActionState } from "react";
import { saveContactAction, type AdminResult } from "@/app/actions/admin";
import { Alert } from "../ui";

export function ContactForm({ whatsapp }: { whatsapp: string }) {
  const [state, action, pending] = useActionState<AdminResult, FormData>(saveContactAction, {});
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label className="label" htmlFor="whatsapp">Seu WhatsApp</label>
        <input className="field" id="whatsapp" name="whatsapp" maxLength={20} required defaultValue={whatsapp} placeholder="+55 41 99999-9999" />
        <p className="mt-1 text-xs text-muted">Com DDD. O botão &ldquo;Enviar comprovante no WhatsApp&rdquo; das suas rifas abre conversa com este número.</p>
      </div>
      {state.error && <Alert tone="bad">{state.error}</Alert>}
      {state.ok && <Alert tone="ok">{state.ok}</Alert>}
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}
