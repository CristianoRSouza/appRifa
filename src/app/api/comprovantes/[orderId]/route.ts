import { z } from "zod";
import { getProofForViewer } from "@/server/raffles";
import { getCurrentUser } from "@/server/session";
import { readProof } from "@/server/storage";

// Comprovante só sai daqui, nunca de uma pasta pública: exige login e ser o dono ou a admin.
export async function GET(_: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Não autorizado", { status: 401 });
  if (!z.uuid().safeParse(orderId).success) return new Response("Não encontrado", { status: 404 });

  const proof = await getProofForViewer(orderId, user);
  const bytes = proof && (await readProof(proof.file));
  if (!proof || !bytes) return new Response("Não encontrado", { status: 404 });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": proof.mime,
      "Content-Disposition": `inline; filename="comprovante-${orderId.slice(0, 8)}.${proof.file.split(".").pop()}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Mesmo que alguém consiga subir um arquivo esquisito, ele abre isolado, sem rodar scripts
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'",
    },
  });
}
