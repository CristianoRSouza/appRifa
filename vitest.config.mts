import { defineConfig } from "vitest/config";
import path from "node:path";

const root = import.meta.dirname;

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
      // fora do Next o pacote "server-only" acusa erro; nos testes ele não tem função
      "server-only": path.resolve(root, "src/test/empty.ts"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // Testes de banco usam um banco separado, recriado a cada execução
    env: { DATABASE_URL: "postgres://rifa:rifa_dev_senha@localhost:5434/rifa_test" },
    globalSetup: ["src/test/global-setup.ts"],
    fileParallelism: false,
  },
});
