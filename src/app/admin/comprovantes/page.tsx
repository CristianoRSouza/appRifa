import { OrderReviewList } from "@/components/admin/review-list";
import { audienceOf, listOrdersForAdmin } from "@/server/raffles";
import { requireAdmin } from "@/server/session";

export const metadata = { title: "Confirmar escolhas" };

export default async function ProofsPage() {
  const admin = await requireAdmin();
  const orders = await listOrdersForAdmin({ audience: audienceOf(admin) ?? admin.id, status: "UNDER_REVIEW" });
  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold">Escolhas para confirmar</h1>
      <p className="mb-5 text-sm text-muted">Da mais antiga para a mais nova. Só confirme depois de receber o pagamento: confirmar coloca as casas no nome da pessoa; recusar libera as casas.</p>
      <OrderReviewList orders={orders} />
    </div>
  );
}
