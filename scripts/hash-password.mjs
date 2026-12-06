// Mesmo formato de src/server/password.ts (scrypt). Usado pelo script da admin, que roda fora do Next.
import { randomBytes, scrypt } from "node:crypto";

export function hashPassword(password) {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${salt.toString("base64")}$${key.toString("base64")}`),
    ),
  );
}
