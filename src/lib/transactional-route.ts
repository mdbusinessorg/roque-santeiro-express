export function isTransactionalRoute(path: string) {
  return /^\/(?:checkout|rastrear|conta\/encomendas)(?:\/|$)/.test(path);
}
