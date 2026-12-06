import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// O caminho vem do ambiente em tempo de execução; o build não precisa (nem deve) empacotar essa pasta
const dir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || "./storage/comprovantes");

// Nome sempre gerado pelo servidor; nunca usamos o nome enviado pelo usuário (evita "../" e afins)
const SAFE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

export async function saveProof(bytes: Uint8Array, ext: string): Promise<string> {
  await mkdir(/*turbopackIgnore: true*/ dir(), { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir(), name), bytes, { flag: "wx" });
  return name;
}

export async function readProof(name: string): Promise<Buffer | null> {
  if (!SAFE_NAME.test(name)) return null;
  try {
    return await readFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir(), name));
  } catch {
    return null;
  }
}

export async function deleteProof(name: string | null | undefined) {
  if (!name || !SAFE_NAME.test(name)) return;
  await unlink(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir(), name)).catch(() => {});
}
