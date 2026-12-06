// Catálogo de pods com foto, para a admin escolher como prêmio.
// As fotos ficam em public/pods (fotos de catálogo de lojas, padronizadas em 640x640 com fundo branco). Para incluir um pod novo: coloque a
// imagem em public/pods/<id>.webp e acrescente uma linha aqui.

export type Pod = { id: string; brand: string; model: string; flavor: string };

export const POD_CATALOG: readonly Pod[] = [
  { id: "ignite-v55-strawberry-ice", brand: "Ignite", model: "V55", flavor: "Strawberry Ice" },
  { id: "ignite-v55-icy-mint", brand: "Ignite", model: "V55", flavor: "Icy Mint" },
  { id: "ignite-v55-minty-melon", brand: "Ignite", model: "V55", flavor: "Minty Melon" },
  { id: "ignite-v80-frozen-mint", brand: "Ignite", model: "V80", flavor: "Frozen Mint" },
  { id: "ignite-v80-arctic-gum", brand: "Ignite", model: "V80", flavor: "Arctic Gum" },
  { id: "ignite-sweet-cool-menthol", brand: "Ignite", model: "V400 Sweet", flavor: "Cool Menthol" },
  { id: "ignite-sweet-banana-cherry", brand: "Ignite", model: "V400 Sweet", flavor: "Banana Cherry" },
  { id: "ignite-sweet-strawberry-apple-watermelon", brand: "Ignite", model: "V400 Sweet", flavor: "Strawberry Apple Watermelon" },
  { id: "elfbar-bc15k-watermelon-ice", brand: "Elf Bar", model: "BC15K", flavor: "Watermelon Ice" },
  { id: "elfbar-bc15k-strawberry-ice", brand: "Elf Bar", model: "BC15K", flavor: "Strawberry Ice" },
  { id: "elfbar-bc15k-green-apple-ice", brand: "Elf Bar", model: "BC15K", flavor: "Green Apple Ice" },
  { id: "elfbar-bc15k-sakura-grape", brand: "Elf Bar", model: "BC15K", flavor: "Sakura Grape" },
  { id: "elfbar-bc15k-mango-magic", brand: "Elf Bar", model: "BC15K", flavor: "Mango Magic" },
];

export function getPod(id: string | null | undefined): Pod | null {
  if (!id) return null;
  return POD_CATALOG.find((p) => p.id === id) ?? null;
}

export function podImage(pod: Pod) {
  return `/pods/${pod.id}.webp`;
}

export function podName(pod: Pod) {
  return `${pod.brand} ${pod.model} – ${pod.flavor}`;
}
