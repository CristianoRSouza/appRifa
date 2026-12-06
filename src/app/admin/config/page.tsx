import { count, eq } from "drizzle-orm";
import { ContactForm } from "@/components/admin/settings-form";
import { InviteLink } from "@/components/admin/invite-link";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureInviteCode, siteUrl } from "@/server/invites";
import { getAdminWhatsapp } from "@/server/raffles";
import { requireAdmin } from "@/server/session";

export const metadata = { title: "Meu link e WhatsApp" };

export default async function ConfigPage() {
  const admin = await requireAdmin();
  const [whatsapp, code, base] = await Promise.all([getAdminWhatsapp(admin.id), ensureInviteCode(admin.id), siteUrl()]);
  const [{ n: clients }] = await db.select({ n: count() }).from(users).where(eq(users.adminId, admin.id));
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="mb-1 text-2xl font-extrabold">Meu link e WhatsApp</h1>
        <p className="text-sm text-muted">Olá, {admin.name.split(" ")[0]}! Aqui ficam o seu link de convite e o número que recebe os comprovantes.</p>
      </div>
      <InviteLink url={`${base}/c/${code}`} clients={clients} />
      <ContactForm whatsapp={whatsapp} />
    </div>
  );
}
