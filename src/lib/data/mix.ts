import type { Product } from "@/lib/types";

/** Intercala produtos de lojas diferentes para a montra ficar misturada (uma loja nunca domina uma fila). */
export function mixByStore<T extends Pick<Product, "store_id">>(products: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const p of products) (groups.get(p.store_id) ?? groups.set(p.store_id, []).get(p.store_id)!).push(p);
  const lists = [...groups.values()].sort((a, b) => b.length - a.length);
  const out: T[] = [];
  for (let i = 0; out.length < products.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

export function mixByPrice<T extends Pick<Product, "price" | "store_id" | "category_id">>(products: readonly T[]): T[] {
  const prices = [...new Set(products.map((p) => Number(p.price)))].sort((a, b) => a - b);
  const tiers = new Map(prices.map((price, index) => [price, Math.floor(index * 3 / prices.length)]));
  const groups: T[][] = [[], [], []];
  for (const product of products) groups[tiers.get(Number(product.price))!].push(product);
  const result: T[] = [];
  while (result.length < products.length) {
    for (const group of groups) {
      if (!group.length) continue;
      const previous = result.at(-1);
      const distinct = previous && group.findIndex((p) => p.store_id !== previous.store_id && p.category_id !== previous.category_id);
      const otherStore = previous && group.findIndex((p) => p.store_id !== previous.store_id);
      const otherCategory = previous && group.findIndex((p) => p.category_id !== previous.category_id);
      const index = [distinct, otherStore, otherCategory].find((i) => i != null && i >= 0) ?? 0;
      result.push(group.splice(index, 1)[0]);
    }
  }
  return result;
}
