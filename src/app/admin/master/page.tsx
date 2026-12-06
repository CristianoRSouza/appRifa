import type { Metadata } from "next";
import Link from "next/link";
import { CreateAdminForm, PersonActions } from "@/components/master/master-ui";
import { Badge } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { ROLE_TEXT, type Role } from "@/lib/roles";
import { countPeople, listPeople } from "@/server/master";
import { listAdmins } from "@/server/raffles";
import { requireMaster } from "@/server/session";

export const metadata: Metadata = { title: "Master" };

const FILTERS: { value: Role | "ALL"; text: string }[] = [
  { value: "ALL", text: "Todos" },
  { value: "ADMIN", text: "Admins" },
  { value: "USER", text: "Jogadores" },
];

const ROLE_TONE = { MASTER: "gold", ADMIN: "info", USER: "muted" } as const;

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ q?: string; papel?: string }> }) {
  await requireMaster(); // além do layout de /admin: esta página é só da master
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const role = (FILTERS.find((f) => f.value === sp.papel)?.value ?? "ALL") as Role | "ALL";
  // "Admins" inclui a master
  const people = (await listPeople({ search: q, role: role === "ADMIN" ? "ALL" : role })).filter((p) =>
    role === "ADMIN" ? p.role !== "USER" : true,
  );
  const totals = await countPeople();
  const admins = (await listAdmins()).map((a) => ({ id: a.id, name: a.name }));

  const href = (papel: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (papel !== "ALL") params.set("papel", papel);
    const s = params.toString();
    return `/admin/master${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Área Master</h1>
        <p className="text-sm text-muted">
          {totals.users} jogadores · {totals.admins} admins. Só você vê esta página.
        </p>
      </div>

      <CreateAdminForm />

      <section className="space-y-3">
        <form className="flex gap-2" action="/admin/master">
          <input className="field" name="q" defaultValue={q} placeholder="Buscar por nome, apelido, e-mail ou telefone" aria-label="Buscar" />
          {role !== "ALL" && <input type="hidden" name="papel" value={role} />}
          <button className="btn-ghost px-4">Buscar</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={href(f.value)}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${role === f.value ? "border-gold bg-gold/10 text-gold" : "border-line text-muted"}`}
            >
              {f.text}
            </Link>
          ))}
        </div>

        {people.length === 0 ? (
          <p className="card p-6 text-center text-muted">Ninguém encontrado.</p>
        ) : (
          <ul className="space-y-3">
            {people.map((p) => (
              <li key={p.id} className={`card space-y-3 p-4 ${p.blocked ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold leading-tight">
                      {p.name} {p.nickname && <span className="font-normal text-muted">({p.nickname})</span>}
                    </p>
                    <p className="break-all text-sm text-muted">{p.email}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {p.blocked && <Badge tone="bad">Bloqueada</Badge>}
                    <Badge tone={ROLE_TONE[p.role]}>{ROLE_TEXT[p.role]}</Badge>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted">Telefone</dt>
                    <dd>{p.phone || "—"}</dd>
                  </div>
                  {p.role !== "USER" && (
                    <div>
                      <dt className="text-xs text-muted">WhatsApp</dt>
                      <dd>{p.whatsapp || <span className="text-bad">não cadastrado</span>}</dd>
                    </div>
                  )}
                  {p.role === "USER" ? (
                    <div>
                      <dt className="text-xs text-muted">Cliente de</dt>
                      <dd>{p.adminName ?? <span className="text-bad">ninguém</span>}</dd>
                    </div>
                  ) : (
                    <div>
                      <dt className="text-xs text-muted">Link de convite</dt>
                      <dd className="font-mono text-xs">{p.inviteCode ? `/c/${p.inviteCode}` : "—"}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-muted">Cadastro</dt>
                    <dd>{formatDate(p.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Escolhas / casas confirmadas</dt>
                    <dd>
                      {p.orders} / {p.paidSquares}
                    </dd>
                  </div>
                </dl>
                <PersonActions id={p.id} role={p.role} blocked={p.blocked} name={p.nickname || p.name} adminId={p.adminId} admins={admins} />
              </li>
            ))}
          </ul>
        )}
        {people.length >= 300 && <p className="text-xs text-muted">Mostrando os 300 primeiros. Use a busca para achar alguém.</p>}
      </section>
    </div>
  );
}
