export function isOnRequest(product: { stock: number; specs?: Record<string, string> | null }) {
  return product.stock <= 0 && product.specs?.Disponibilidade === "Sob encomenda";
}
