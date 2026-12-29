"use client";

import { motion, AnimatePresence } from "motion/react";
import { interact, track } from "@/lib/tracking";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/ui/native-link";
import { Check, Heart, Minus, Plus, ShoppingCart } from "lucide-react";
import { cartQuantityLimit, useCart, type CartItem } from "@/lib/cart/cart";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn, kz } from "@/lib/utils";
import { tapFeedback } from "@/lib/native";
import { WhatsAppPurchase } from "@/components/store/whatsapp-purchase";
import { type ProductVariant, variantLabel } from "@/lib/product-variants";
import { useVariantImage } from "@/components/store/variant-selection";

export function ProductActions({ item: base, variants = [] }: { item: Omit<CartItem, "quantity">; variants?: ProductVariant[] }) {
  const { add } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const { select } = useVariantImage();
  const chosen = variants.find(v => v.size === size && v.color === color);
  const needsChoice = !!variants.length && !chosen;
  const item = chosen ? { ...base, variant_id: chosen.id, variantLabel: variantLabel(chosen), image: chosen.image ?? base.image,
    price: chosen.price ?? base.price, stock: chosen.stock ?? base.stock, supplierFulfilled: chosen.stock == null && base.supplierFulfilled } : base;
  const colors = [...new Map(variants.filter(v => v.color).map(v => [v.color!, v.swatch])).entries()];
  const sizes = [...new Set(variants.filter(v => v.size && (!color || v.color === color)).map(v => v.size!))];
  const choose = (nextSize: string | null, nextColor: string | null) => {
    setSize(nextSize); setColor(nextColor); setQty(1);
    select(variants.find(v => v.size === nextSize && v.color === nextColor)?.image ?? null);
  };
  const [added, setAdded] = useState(false);
  const [savedBy, setSavedBy] = useState<string | null>(null);
  const [favError, setFavError] = useState("");
  const favBusy = useRef(false);
  const fav = !!user && savedBy === user.id;
  const out = !needsChoice && cartQuantityLimit(item) <= 0;

  useEffect(() => {
    if (!user) return;
    let active = true;
    void supabaseBrowser().from("wishlists").select("product_id").eq("user_id", user.id).eq("product_id", item.product_id).maybeSingle()
      .then(({ data }) => { if (active && !favBusy.current) setSavedBy(data ? user.id : null); });
    return () => { active = false; };
  }, [user, item.product_id]);

  async function toggleFav() {
    tapFeedback();
    if (!user) return router.push(`/entrar?next=/produto/${item.slug}`);
    if (favBusy.current) return;
    favBusy.current = true;
    setFavError("");
    try {
      const sb = supabaseBrowser();
      const { error } = fav
        ? await sb.from("wishlists").delete().eq("user_id", user.id).eq("product_id", item.product_id)
        : await sb.from("wishlists").upsert({ user_id: user.id, product_id: item.product_id });
      if (error) throw error;
      if (!fav) { track("AddToWishlist", { content_ids: [item.product_id], content_type: "product", value: Number(item.price), currency: "AOA" }); interact({ kind: "wishlist", product_id: item.product_id }); }
      setSavedBy(fav ? null : user.id);
      window.dispatchEvent(new Event("rse-wishlist"));
    } catch { setFavError("Não foi possível actualizar os favoritos."); }
    finally { favBusy.current = false; }
  }
  function addCart(go?: boolean) {
    if (out || needsChoice) return;
    tapFeedback();
    add(item, qty);
    track("AddToCart", { content_ids: [item.product_id], content_type: "product", value: Number(item.price) * qty, currency: "AOA", num_items: qty });
    interact({ kind: "cart", product_id: item.product_id });
    if (go) router.push("/checkout"); else { setAdded(true); setTimeout(() => setAdded(false), 1800); }
  }

  return (
    <div className="space-y-3">
      {!!variants.length && <>
        <p className="text-2xl font-extrabold text-brand-800">{needsChoice && "Desde "}{kz(needsChoice ? Math.min(...variants.map(v => v.price ?? base.price)) : item.price)}</p>
        {!!colors.length && <fieldset><legend className="label">Cor</legend><div className="flex flex-wrap gap-2">{colors.map(([value, swatch]) => <button type="button" key={value} aria-pressed={color === value} onClick={() => choose(variants.some(v => v.color === value && v.size === size) ? size : null, value)} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm", color === value ? "border-brand-700 bg-brand-50" : "border-line")}>{swatch && <span aria-hidden className="size-4 rounded-full border border-black/20" style={{ backgroundColor: swatch }} />}{value}</button>)}</div></fieldset>}
        {!!sizes.length && <fieldset><legend className="label">Tamanho</legend><div className="flex flex-wrap gap-2">{sizes.map(value => <button type="button" key={value} aria-pressed={size === value} onClick={() => choose(value, color)} className={cn("min-h-11 rounded-xl border px-3 text-sm", size === value ? "border-brand-700 bg-brand-50" : "border-line")}>{value}</button>)}</div></fieldset>}
        {needsChoice && <p className="text-sm text-ink/65">Seleccione as opções para comprar.</p>}
      </>}
      <div className="flex items-center gap-3">
        {!out && !needsChoice && <div className="glass flex items-center rounded-full p-1">
          <button aria-label="Menos" className="grid h-9 w-9 place-items-center rounded-full active:bg-brand-100" onClick={() => setQty(Math.max(1, qty - 1))}><Minus className="h-4 w-4" /></button>
          <span className="w-8 text-center font-semibold">{qty}</span>
          <button aria-label="Mais" className="grid h-9 w-9 place-items-center rounded-full active:bg-brand-100" onClick={() => setQty(Math.min(cartQuantityLimit(item), qty + 1))}><Plus className="h-4 w-4" /></button>
        </div>}
        {!item.supplierFulfilled && !needsChoice && <span className={cn("text-sm font-medium", out ? "text-red-600" : item.stock < 10 ? "text-amber-600" : "text-emerald-600")}>
          {out ? "Esgotado" : item.stock < 10 ? item.stock === 1 ? "Última unidade" : `Últimas ${item.stock} unidades` : "Em stock"}
        </span>}
        <button onClick={toggleFav} aria-label="Favorito" aria-pressed={fav} className="glass ml-auto grid h-11 w-11 place-items-center rounded-full">
          <motion.span key={String(fav)} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.25, 1] }} transition={{ duration: 0.35 }} className="grid place-items-center">
            <Heart className={cn("h-5 w-5", fav ? "fill-brand-600 text-brand-600" : "text-ink/70")} />
          </motion.span>
        </button>
      </div>
      {favError && <p role="alert" className="text-sm text-red-700">{favError}</p>}
      <div className="fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-30 flex gap-2 px-3 md:static md:px-0">
        <button disabled={out || needsChoice} onClick={() => addCart()} className="btn-ghost h-12 flex-1 border-brand-200 bg-white/90 !px-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(added)} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.18 }} className="flex items-center gap-2">
              {added ? <Check className="h-5 w-5 text-emerald-600" /> : <ShoppingCart className="h-5 w-5" />}{added ? "Adicionado" : "Adicionar"}
            </motion.span>
          </AnimatePresence>
        </button>
        <button disabled={out || needsChoice} onClick={() => addCart(true)} className="btn-primary h-12 flex-1 !px-2">Comprar agora</button>
      </div>
      {!out && !needsChoice && <WhatsAppPurchase items={[{ ...item, quantity: qty }]} className="w-full" />}
      {added && <Link href="/carrinho" className="flex min-h-11 items-center justify-center text-sm font-semibold underline">Ver carrinho</Link>}
    </div>
  );
}
