"use client";

import { useActionState } from "react";
import { changePasswordAction, type MasterResult } from "@/app/actions/master";
import { Alert } from "./ui";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<MasterResult, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="card space-y-3 p-5">
      <h2 className="font-bold">Trocar senha</h2>
      <div>
        <label className="label" htmlFor="current">Senha atual</label>
        <input className="field" id="current" name="current" type="password" autoComplete="current-password" required maxLength={128} />
      </div>
      <div>
        <label className="label" htmlFor="next">Senha nova (mín. 8 caracteres)</label>
        <input className="field" id="next" name="next" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Repita a senha nova</label>
        <input className="field" id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={128} />
      </div>
      {state.error && <Alert tone="bad">{state.error}</Alert>}
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Salvando…" : "Trocar senha"}</button>
    </form>
  );
}
