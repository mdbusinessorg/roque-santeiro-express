"use client";

import type { ProductVariant } from "@/lib/product-variants";

export function VariantEditor({ variants, images, onChange }: { variants: ProductVariant[]; images: string[]; onChange: (v: ProductVariant[]) => void }) {
  function update(id: string, patch: Partial<ProductVariant>) {
    onChange(variants.map(v => v.id === id ? { ...v, ...patch } : v));
  }
  return <fieldset className="space-y-3 rounded-xl border border-line p-3">
    <legend className="label px-1">Tamanhos e cores</legend>
    <p className="text-xs text-ink/65">Uma linha por combinação vendida. Preço e stock em branco usam os valores do produto. Para seleccionar uma fotografia, adicione-a à galeria primeiro.</p>
    {variants.map((v, i) => <div key={v.id} className="grid grid-cols-2 gap-2 rounded-xl bg-mist p-3">
      <div className="col-span-2 flex items-center justify-between gap-2"><b className="text-sm">Opção {i + 1}</b><button type="button" className="min-h-11 px-2 text-sm text-red-700" onClick={() => onChange(variants.filter(row => row.id !== v.id))}>Remover</button></div>
      <label className="min-w-0 text-xs">Tamanho<input maxLength={60} className="input" value={v.size ?? ""} onChange={e => update(v.id, { size: e.target.value || null })} /></label>
      <label className="min-w-0 text-xs">Cor<input maxLength={60} className="input" value={v.color ?? ""} onChange={e => update(v.id, { color: e.target.value || null })} /></label>
      <label className="min-w-0 text-xs">Amostra (opcional)<input maxLength={7} pattern="#[A-Fa-f0-9]{6}" placeholder="#000000" className="input" value={v.swatch ?? ""} onChange={e => update(v.id, { swatch: e.target.value || null })} /></label>
      <label className="min-w-0 text-xs">Preço em Kz<input type="number" min="0.01" step="0.01" className="input" value={v.price ?? ""} onChange={e => update(v.id, { price: e.target.value ? Number(e.target.value) : null })} /></label>
      <label className="min-w-0 text-xs">Stock próprio<input type="number" min="0" max="999999999" className="input" value={v.stock ?? ""} onChange={e => update(v.id, { stock: e.target.value ? Number(e.target.value) : null })} /></label>
      <label className="min-w-0 text-xs">Foto<select className="input" value={v.image && images.includes(v.image) ? v.image : ""} onChange={e => update(v.id, { image: e.target.value || null })}><option value="">Foto principal</option>{images.map((src, idx) => <option key={src} value={src}>Foto {idx + 1}</option>)}</select></label>
    </div>)}
    <button type="button" disabled={variants.length >= 80} className="btn-ghost min-h-11" onClick={() => onChange([...variants, { id: crypto.randomUUID(), size: null, color: null, swatch: null, stock: null, price: null, image: null }])}>Adicionar opção</button>
  </fieldset>;
}

export function cleanVariants(variants: ProductVariant[], images: string[]) {
  return variants.map(v => ({ ...v, size: v.size?.trim() || null, color: v.color?.trim() || null, image: images.includes(v.image ?? "") ? v.image : null }));
}
