// Regras do jogo num lugar só: valem para o servidor e para as telas.
// Quantas casas a rifa tem: a admin escolhe ao criar, dentro destes limites.
export const DEFAULT_SQUARES = 40;
export const MIN_SQUARES = 2;
export const MAX_SQUARES = 100;
/** Atalhos de quantidade no formulário de nova rifa. */
export const SQUARE_PRESETS = [2, 5, 10, 20, 40, 50, 100] as const;
/** Máximo de casas numa única reserva. */
export const MAX_SQUARES_PER_ORDER = 10;
/** Máximo de escolhas esperando a confirmação da admin por pessoa (evita alguém "segurar" a rifa inteira). */
export const MAX_OPEN_ORDERS_PER_USER = 3;
/**
 * Máximo de casas que uma pessoa pode deixar esperando a admin NUMA MESMA rifa. Como as escolhas não
 * expiram, isso impede que poucas contas (ou um robô) bloqueiem a cartela inteira.
 */
export const MAX_PENDING_SQUARES_PER_RAFFLE = 5;
/** Passo dos botões + e − do valor de cada casa (R$ 1,00). */
export const PRICE_STEP_CENTS = 100;
export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 100_000;
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
