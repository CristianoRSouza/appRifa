"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type FormState } from "@/app/actions/auth";
import { Alert } from "./ui";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input className="field" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error && <Alert tone="bad">{state.error}</Alert>}
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
      <p className="text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link className="font-semibold text-gold" href={`/cadastrar?next=${encodeURIComponent(next)}`}>Cadastre-se</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next, admins }: { next: string; admins?: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {admins && (
        <div>
          <label className="label" htmlFor="adminId">Sua admin</label>
          <select className="field" id="adminId" name="adminId" required defaultValue={state.values?.adminId ?? ""}>
            <option value="" disabled>Escolha quem organiza as suas rifas</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">Você vai ver só as rifas dela. Depois não dá para trocar sozinho.</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="name">Nome completo</label>
        <input className="field" id="name" name="name" autoComplete="name" required minLength={5} maxLength={80} defaultValue={state.values?.name} />
      </div>
      <div>
        <label className="label" htmlFor="nickname">Apelido</label>
        <input className="field" id="nickname" name="nickname" autoComplete="nickname" required minLength={2} maxLength={20} placeholder="Como quer aparecer na cartela" defaultValue={state.values?.nickname} />
        <p className="mt-1 text-xs text-muted">É o que aparece na casa quando a admin confirmar.</p>
      </div>
      <div>
        <label className="label" htmlFor="phone">Telefone (WhatsApp)</label>
        <input className="field" id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(13) 99999-9999" required defaultValue={state.values?.phone} />
      </div>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input className="field" id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="mt-1 text-xs text-muted">Pelo menos 8 caracteres.</p>
      </div>
      <label className="flex items-start gap-2 text-sm text-muted">
        <input type="checkbox" required className="mt-1 accent-[var(--gold)]" />
        Tenho 18 anos ou mais.
      </label>
      {state.error && <Alert tone="bad">{state.error}</Alert>}
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Criando conta…" : "Criar conta"}</button>
      <p className="text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link className="font-semibold text-gold" href={`/entrar?next=${encodeURIComponent(next)}`}>Entrar</Link>
      </p>
    </form>
  );
}
