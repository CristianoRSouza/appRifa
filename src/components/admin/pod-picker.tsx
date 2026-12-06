"use client";

import { POD_CATALOG, podImage, type Pod } from "@/lib/pods";

/** Grade com as fotos do catálogo para a admin escolher o pod do prêmio. Valor vazio = sem foto. */
export function PodPicker({ name, value, onChange }: { name?: string; value: string; onChange: (pod: Pod | null) => void }) {
  const brands = [...new Set(POD_CATALOG.map((p) => `${p.brand} ${p.model}`))];
  return (
    <div>
      {name && <input type="hidden" name={name} value={value} />}
      <div className="mb-2 flex items-center justify-between">
        <span className="label mb-0">Foto do pod</span>
        {value && (
          <button type="button" className="text-sm font-semibold text-muted hover:text-ink" onClick={() => onChange(null)}>
            Sem foto
          </button>
        )}
      </div>
      <div className="space-y-3">
        {brands.map((group) => (
          <div key={group}>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{group}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {POD_CATALOG.filter((p) => `${p.brand} ${p.model}` === group).map((pod) => {
                const selected = pod.id === value;
                return (
                  <button
                    key={pod.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange(pod)}
                    className={`overflow-hidden rounded-xl border-2 bg-surface-2 text-left transition ${selected ? "border-gold" : "border-transparent hover:border-line"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- imagens locais e pequenas */}
                    <img src={podImage(pod)} alt="" className="aspect-square w-full bg-white object-contain" loading="lazy" />
                    <span className={`block px-1.5 py-1 text-[11px] leading-tight ${selected ? "font-bold text-gold" : "text-muted"}`}>{pod.flavor}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
