import { redirect } from "next/navigation";
import Link from "next/link";
import { RegisterForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/server/session";
import { findAdminByInvite, inviteFromCookie, listSelectableAdmins } from "@/server/invites";

export const metadata = { title: "Criar conta" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (await getCurrentUser()) redirect(target);
  // Com link de convite a admin já vem escolhida; sem link, a pessoa escolhe no select
  const inviter = await findAdminByInvite(await inviteFromCookie());
  const admins = inviter ? undefined : await listSelectableAdmins();
  if (admins && admins.length === 0)
    return (
      <div className="mx-auto max-w-sm space-y-4">
        <h1 className="text-2xl font-bold">Criar conta</h1>
        <p className="card p-5 text-sm text-muted">O cadastro ainda não está aberto. Tente de novo mais tarde.</p>
      </div>
    );
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 text-2xl font-bold">Criar conta</h1>
      {inviter && (
        <p className="mb-2 rounded-xl border border-gold/30 bg-gold/10 px-3.5 py-2.5 text-sm text-gold">
          Convite de <strong>{inviter.name.split(" ")[0]}</strong>: você vai ver as rifas dela.
        </p>
      )}
      <p className="mb-6 text-sm text-muted">Seu nome completo, telefone e e-mail ficam visíveis só para a admin. Na cartela aparece apenas o apelido.</p>
      <div className="card p-5">
        <RegisterForm next={target} admins={admins} />
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        <Link href="/" className="text-muted underline">Voltar</Link>
      </p>
    </div>
  );
}
