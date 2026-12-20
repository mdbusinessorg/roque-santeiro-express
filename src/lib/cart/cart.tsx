"use client";

import * as React from "react";
import { cartLineKey } from "@/lib/product-variants";

export type CartItem = {
  product_id: string; slug: string; name: string; image: string; price: number; compare_at_price: number | null;
  store_id: string; store_name: string; store_slug: string; stock: number; quantity: number; supplierFulfilled?: boolean;
  variant_id?: string; variantLabel?: string;
};

export function cartQuantityLimit(item: Pick<CartItem, "stock" | "supplierFulfilled">) {
  return item.supplierFulfilled ? 2_147_483_647 : item.stock;
}

type Ctx = {
  items: CartItem[]; count: number; subtotal: number; ready: boolean;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const CartContext = React.createContext<Ctx | null>(null);
const KEY = "rse_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch {}
    setReady(true);
  }, []);
  React.useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(items)); }, [items, ready]);

  const value = React.useMemo<Ctx>(() => ({
    items, ready,
    count: items.reduce((a, i) => a + i.quantity, 0),
    subtotal: items.reduce((a, i) => a + i.quantity * i.price, 0),
    add: (item, qty = 1) => setItems((prev) => {
      const key = cartLineKey(item);
      if (prev.some((p) => cartLineKey(p) === key)) return prev.map((p) => cartLineKey(p) === key ? { ...p, ...item, quantity: Math.min(p.quantity + qty, cartQuantityLimit(item)) } : p);
      return [...prev, { ...item, quantity: Math.min(qty, cartQuantityLimit(item)) }];
    }),
    setQty: (id, qty) => setItems((prev) => prev.map((p) => cartLineKey(p) === id ? { ...p, quantity: Math.max(1, Math.min(qty, cartQuantityLimit(p))) } : p)),
    remove: (id) => setItems((prev) => prev.filter((p) => cartLineKey(p) !== id)),
    clear: () => { try { localStorage.removeItem(KEY); } catch {} setItems([]); },
  }), [items, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = React.useContext(CartContext);
  if (!c) throw new Error("CartProvider missing");
  return c;
}
