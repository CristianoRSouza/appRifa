import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/change-password-form";
import { Alert, Badge } from "@/components/ui";
import { ROLE_TEXT } from "@/lib/roles";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const user = await requireUser("/conta");
  const { ok } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="text-2xl font-extrabold">Minha conta</h1>
      <div className="card space-y-2 p-5 text-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-base font-bold">{user.name}</p>
          <Badge tone={user.role === "USER" ? "muted" : "gold"}>{ROLE_TEXT[user.role]}</Badge>
        </div>
        {user.nickname && <p><span className="text-muted">Apelido:</span> {user.nickname}</p>}
        <p className="break-all"><span className="text-muted">E-mail:</span> {user.email}</p>
        <p><span className="text-muted">Telefone:</span> {user.phone}</p>
      </div>
      {user.mustChangePassword && (
        <Alert tone="bad">
          Você entrou com uma senha provisória. Crie a sua senha agora: em &quot;Senha atual&quot;, digite a senha provisória que recebeu.
        </Alert>
      )}
      {ok && <Alert tone="ok">Senha trocada. Os outros aparelhos conectados foram desconectados.</Alert>}
      <ChangePasswordForm />
    </div>
  );
}
