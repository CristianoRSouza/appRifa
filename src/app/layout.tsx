import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { APP_NAME } from "@/lib/brand";
import { audienceOf, countPendingReviews } from "@/server/raffles";
import { getCurrentUser } from "@/server/session";
import "./globals.css";
import { isAdmin } from "@/lib/roles";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Faça sua aposta.",
};

export const viewport: Viewport = { themeColor: "#0b0d12" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const pending = user && isAdmin(user.role) ? await countPendingReviews(audienceOf(user) ?? user.id) : 0;

  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
          <nav className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3">
            <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold text-sm font-black text-black">R</span>
              {APP_NAME}
            </Link>
            {user ? (
              <>
                {isAdmin(user.role) ? (
                  <Link href="/admin" className="btn-ghost relative px-3 py-1.5 text-sm">
                    Painel
                    {pending > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-[11px] font-bold text-white">
                        {pending}
                      </span>
                    )}
                  </Link>
                ) : (
                  <Link href="/meus-numeros" className="btn-ghost px-3 py-1.5 text-sm">
                    Meus números
                  </Link>
                )}
                <Link href="/conta" className="px-2 py-1.5 text-sm text-muted hover:text-ink">
                  Conta
                </Link>
                <form action={logoutAction}>
                  <button className="px-2 py-1.5 text-sm text-muted hover:text-ink">Sair</button>
                </form>
              </>
            ) : (
              <Link href="/entrar" className="btn-gold px-3 py-1.5 text-sm">
                Entrar
              </Link>
            )}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-line py-4 text-center text-xs text-muted">
          {APP_NAME} · Jogue com responsabilidade. Proibido para menores de 18 anos.
        </footer>
      </body>
    </html>
  );
}
