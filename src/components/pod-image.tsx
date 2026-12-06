"use client";

import { useEffect, useState } from "react";
import { getPod, podImage, podName } from "@/lib/pods";

/**
 * Foto pequena do pod do prêmio. Com `zoom`, tocar na foto abre ela grande por cima da tela
 * (fecha tocando fora, no X ou com Esc). Sem `zoom` (ex.: dentro de um link), é só a miniatura.
 */
export function PodImage({ podId, size = 64, zoom = true }: { podId: string | null; size?: number; zoom?: boolean }) {
  const pod = getPod(podId);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!pod) return null;
  const name = podName(pod);
  const thumb = (
    // eslint-disable-next-line @next/next/no-img-element -- imagens locais e pequenas; o otimizador não ajuda aqui
    <img src={podImage(pod)} alt={name} width={size} height={size} className="aspect-square rounded-lg border border-line bg-white object-contain" style={{ width: size, height: size }} />
  );

  if (!zoom) return thumb;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="group relative shrink-0 cursor-zoom-in" aria-label={`Ver foto maior: ${name}`}>
        {thumb}
        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-[11px] text-white transition group-hover:bg-gold group-hover:text-black">
          +
        </span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={name}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-6"
          onClick={() => setOpen(false)}
        >
          <button type="button" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-2xl text-white" aria-label="Fechar">
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element -- idem */}
          <img src={podImage(pod)} alt={name} className="h-auto max-h-[75vh] w-[min(88vw,380px)] rounded-xl object-contain shadow-2xl" />
          <p className="text-center font-semibold text-white">{name}</p>
        </div>
      )}
    </>
  );
}
