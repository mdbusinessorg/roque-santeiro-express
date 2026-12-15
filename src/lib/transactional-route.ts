export function isTransactionalRoute(path: string) {
  return /^\/(?:checkout|rastrear|conta\/encomendas)(?:\/|$)/.test(path);
}

export function hideStorefrontOverlays(path: string) {
  return isTransactionalRoute(path) || /^\/(?:lojas|loja|servicos|admin)(?:\/|$)/.test(path);
}
