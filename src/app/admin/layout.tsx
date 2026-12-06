import Link from "next/link";
import { audienceOf, countPendingReviews, getAdminWhatsapp } from "@/server/raffles";
import { requireAdmin } from "@/server/session";
import { isMaster } from "@/lib/roles";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin(); // toda página dentro de /admin exige a admin logada
  const pending = await countPendingReviews(audienceOf(admin) ?? admin.id);
  const hasWhatsapp = !!(await getAdminWhatsapp(admin.id));
  const links = [
    { href: "/admin", text: "Rifas" },
    { href: "/admin/comprovantes", text: "Confirmar", count: pending },
    { href: "/admin/config", text: "Meu link e WhatsApp", warn: !hasWhatsapp },
    ...(isMaster(admin.role) ? [{ href: "/admin/master", text: "★ Master" }] : []),
  ];
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn-ghost px-3 py-1.5 text-sm">
            {l.text}
            {!!l.count && <span className="rounded-full bg-bad px-1.5 text-xs font-bold text-white">{l.count}</span>}
            {l.warn && <span className="rounded-full bg-gold px-1.5 text-xs font-bold text-black">!</span>}
          </Link>
        ))}
        <Link href="/admin/rifas/nova" className="btn-gold ml-auto px-3 py-1.5 text-sm">+ Nova rifa</Link>
      </div>
      {!hasWhatsapp && (
        <p className="mb-5 rounded-xl border border-gold/30 bg-gold/15 px-3.5 py-2.5 text-sm text-gold">
          Cadastre seu WhatsApp em <Link href="/admin/config" className="font-bold underline">Meu link e WhatsApp</Link> para receber os
          comprovantes das suas rifas.
        </p>
      )}
      {children}
    </div>
  );
}
