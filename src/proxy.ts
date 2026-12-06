import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

// Freio geral contra rajadas de requisições vindas de um mesmo IP, antes de chegar em qualquer página
// ou ação. Os limites mais finos (login, cadastro, escolha) continuam nas próprias ações.
// Só liga atrás do proxy confiável (TRUST_PROXY=true, como no docker-compose.prod.yml): sem ele não
// há IP real confiável, e um limite único travaria todo mundo junto.
const PAGE_LIMIT = 120; // páginas por minuto por IP
const ACTION_LIMIT = 40; // envios (POST) por minuto por IP

export function proxy(request: NextRequest) {
  if (process.env.TRUST_PROXY !== "true") return NextResponse.next();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return NextResponse.next();

  const isPost = request.method === "POST";
  const result = isPost ? rateLimit(`all-post:${ip}`, ACTION_LIMIT, 60_000) : rateLimit(`all-get:${ip}`, PAGE_LIMIT, 60_000);
  if (result.ok) return NextResponse.next();

  return new NextResponse("Muitas requisições. Espere um pouco e tente de novo.", {
    status: 429,
    headers: { "Retry-After": String(result.retryInSec), "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  // Arquivos estáticos (CSS, JS, imagens e fotos dos pods) ficam de fora para a página carregar normalmente
  matcher: ["/((?!_next/static|_next/image|favicon.ico|pods/).*)"],
};
