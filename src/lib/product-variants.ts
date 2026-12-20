export type ProductVariant = {
  id: string;
  size: string | null;
  color: string | null;
  swatch: string | null;
  price: number | null;
  stock: number | null;
  image: string | null;
};

export function variantLabel(v: Pick<ProductVariant, "size" | "color">) {
  return [v.color, v.size].filter(Boolean).join(" · ");
}

export function cartLineKey(item: { product_id: string; variant_id?: string | null }) {
  return item.variant_id ? `${item.product_id}:${item.variant_id}` : item.product_id;
}

export function checkoutLines<T extends { product_id: string; variant_id?: string | null; quantity: number }>(items: T[]) {
  return items.map(({ product_id, variant_id, quantity }) => ({ product_id, ...(variant_id ? { variant_id } : {}), quantity }))
    .sort((a, b) => cartLineKey(a).localeCompare(cartLineKey(b)));
}
