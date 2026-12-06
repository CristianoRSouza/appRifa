import { ContactForm } from "@/components/admin/settings-form";
import { getAdminWhatsapp } from "@/server/raffles";
import { requireAdmin } from "@/server/session";

export const metadata = { title: "Meu WhatsApp" };

export default async function ConfigPage() {
  const admin = await requireAdmin();
  const whatsapp = await getAdminWhatsapp(admin.id);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-1 text-2xl font-extrabold">Meu WhatsApp</h1>
      <p className="mb-5 text-sm text-muted">
        Olá, {admin.name.split(" ")[0]}! Cada admin tem o seu número. Quem jogar nas rifas em que você é a responsável manda o
        comprovante para este WhatsApp.
      </p>
      <ContactForm whatsapp={whatsapp} />
    </div>
  );
}
