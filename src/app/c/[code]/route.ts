import { NextResponse, type NextRequest } from "next/server";
import { attachClient, findAdminByInvite, INVITE_COOKIE } from "@/server/invites";
import { getCurrentUser } from "@/server/session";

// Link de convite da admin: /c/<código>.
// - Sem conta: guarda o convite e leva para o cadastro (a conta nasce como cliente desta admin).
// - Logado sem admin: vira cliente desta admin.
// - Logado com outra admin: não muda (só a master troca a admin de alguém).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const admin = await findAdminByInvite(code.toLowerCase());
  // Location relativo: funciona atrás de qualquer proxy, sem depender do domínio que o servidor enxerga
  const to = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });
  if (!admin) return to("/?convite=invalido");

  const user = await getCurrentUser();
  if (user) {
    if (user.role === "USER" && !user.adminId) await attachClient(user.id, admin.id);
    return to(user.role === "USER" && user.adminId && user.adminId !== admin.id ? "/?convite=outra" : "/");
  }

  const res = to("/cadastrar");
  res.cookies.set(INVITE_COOKIE, code.toLowerCase(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 86_400,
  });
  return res;
}
