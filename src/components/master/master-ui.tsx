"use client";

import { useActionState, useState, useTransition } from "react";
import {
  createAdminAction,
  resetPasswordAction,
  setBlockedAction,
  setClientAdminAction,
  setRoleAction,
  type MasterResult,
} from "@/app/actions/master";
import { Alert } from "../ui";

/** Mostra a senha provisória uma única vez, com botão de copiar. */
function NewPassword({ password, who }: { password: string; who?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-gold/50 bg-gold/10 p-3.5">
      <p className="text-sm text-muted">Senha provisória{who ? ` de ${who}` : ""} (aparece só agora):</p>
      <div className="mt-1.5 flex items-center gap-2">
        <code className="flex-1 select-all rounded-lg bg-black/40 px-3 py-2 font-mono text-lg font-bold tracking-wider text-gold">{password}</code>
        <button
          type="button"
          className="btn-ghost px-3 py-2 text-sm"
          onClick={() => {
            navigator.clipboard.writeText(password).then(() => setCopied(true));
          }}
        >
          {copied ? "Copiada" : "Copiar"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-muted">Passe para a pessoa. No primeiro acesso, ela é levada direto para criar a própria senha.</p>
    </div>
  );
}

export function CreateAdminForm() {
  const [state, action, pending] = useActionState<MasterResult, FormData>(createAdminAction, {});
  const v = state.values ?? {};
  return (
    <form action={action} className="card space-y-3 p-5" key={state.password ?? "form"}>
      <h2 className="font-bold">Criar admin</h2>
      <p className="text-xs text-muted">
        A admin cuida das rifas e confirma as escolhas. Ela <strong>não</strong> vê esta área Master.
      </p>
      <div>
        <label className="label" htmlFor="adm-name">Nome completo</label>
        <input className="field" id="adm-name" name="name" required maxLength={80} defaultValue={v.name} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="adm-email">E-mail</label>
          <input className="field" id="adm-email" name="email" type="email" required maxLength={120} defaultValue={v.email} />
        </div>
        <div>
          <label className="label" htmlFor="adm-phone">WhatsApp (recebe os comprovantes)</label>
          <input className="field" id="adm-phone" name="phone" inputMode="tel" required maxLength={20} placeholder="41 99999-9999" defaultValue={v.phone} />
        </div>
      </div>
      {state.error && <Alert tone="bad">{state.error}</Alert>}
      {state.ok && <Alert tone="ok">{state.ok}</Alert>}
      {state.password && <NewPassword password={state.password} who={state.who} />}
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Criando…" : "Criar admin"}</button>
    </form>
  );
}

export function PersonActions({
  id,
  role,
  blocked,
  name,
  adminId,
  admins,
}: {
  id: string;
  role: "USER" | "ADMIN" | "MASTER";
  blocked: boolean;
  name: string;
  adminId: string | null;
  admins: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<MasterResult>({});
  const [clientOf, setClientOf] = useState(adminId ?? "");
  if (role === "MASTER") return null;
  const run = (fn: () => Promise<MasterResult>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => setResult(await fn()));
  };
  return (
    <div className="space-y-2">
      {role === "USER" && (
        <div className="flex gap-2">
          <select className="field py-1.5 text-sm" value={clientOf} onChange={(e) => setClientOf(e.target.value)} aria-label={`Admin de ${name}`}>
            {!adminId && <option value="">Sem admin (não vê rifas)</option>}
            {admins.map((a) => (
              <option key={a.id} value={a.id}>
                Cliente de {a.name}
              </option>
            ))}
          </select>
          <button
            className="btn-ghost px-3 py-1.5 text-xs"
            disabled={pending || !clientOf || clientOf === (adminId ?? "")}
            onClick={() => run(() => setClientAdminAction(id, clientOf))}
          >
            Mudar
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {role === "USER" ? (
          <button className="btn-ghost px-3 py-1.5 text-xs" disabled={pending} onClick={() => run(() => setRoleAction(id, "ADMIN"), `Tornar ${name} admin?`)}>
            Tornar admin
          </button>
        ) : (
          <button
            className="btn-ghost px-3 py-1.5 text-xs"
            disabled={pending}
            onClick={() => run(() => setRoleAction(id, "USER"), `Tirar o acesso de admin de ${name}? As rifas e os clientes dela passam para você, e o link de convite dela para de funcionar.`)}
          >
            Tirar admin
          </button>
        )}
        <button
          className="btn-ghost px-3 py-1.5 text-xs"
          disabled={pending}
          onClick={() => run(() => resetPasswordAction(id), `Gerar uma senha nova para ${name}? A senha atual deixa de funcionar.`)}
        >
          Redefinir senha
        </button>
        <button
          className={`btn-ghost px-3 py-1.5 text-xs ${blocked ? "" : "text-bad"}`}
          disabled={pending}
          onClick={() => run(() => setBlockedAction(id, !blocked), blocked ? undefined : `Bloquear ${name}? A pessoa sai na hora e não consegue entrar.`)}
        >
          {blocked ? "Desbloquear" : "Bloquear"}
        </button>
      </div>
      {result.error && <Alert tone="bad">{result.error}</Alert>}
      {result.ok && !result.password && <Alert tone="ok">{result.ok}</Alert>}
      {result.password && <NewPassword password={result.password} who={name} />}
    </div>
  );
}
