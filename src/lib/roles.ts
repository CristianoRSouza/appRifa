// Papéis: USER (jogador) < ADMIN (cuida das rifas) < MASTER (dono: gerencia usuários e admins).
export type Role = "USER" | "ADMIN" | "MASTER";

/** Acessa o painel das rifas (admin comum e master). */
export const isAdmin = (role: Role | null | undefined) => role === "ADMIN" || role === "MASTER";

/** Acessa a área Master (usuários, admins, senhas). */
export const isMaster = (role: Role | null | undefined) => role === "MASTER";

export const ROLE_TEXT: Record<Role, string> = { USER: "Jogador", ADMIN: "Admin", MASTER: "Master" };
