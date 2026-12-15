export const movementLabels: Record<string, string> = { order: "Encomenda", proof: "Comprovativo", booking: "Marcação", store: "Candidatura de loja", review: "Avaliação", partner: "Roque Partners" };
export const movementRoutes: Record<string, string> = { order: "/admin/pagamentos", proof: "/admin/pagamentos", booking: "/admin/servicos", store: "/admin", review: "/admin/avaliacoes", partner: "/admin/partners" };
export const actionLabels: Record<string, string> = { payment: "Confirmar pagamento", booking_confirm: "Confirmar marcação", booking_cancel: "Cancelar marcação", store_approve: "Aprovar loja", store_reject: "Rejeitar loja", message_order: "Enviar mensagem ao cliente", message_booking: "Enviar mensagem ao cliente", message_venue: "Enviar mensagem ao espaço", message_store: "Enviar mensagem à loja", message_partner: "Enviar mensagem ao parceiro" };
export type Movement = { kind: string; id: string; title: string; detail: string; status: string; has_phone: boolean; has_venue_phone: boolean; unread: boolean; created_at: string };
export type MovementFeed = { items: Movement[]; checked: string; counts: Record<string, number> };

export function movementActions(item: Movement) {
  const actions: string[] = [];
  if (["order", "proof"].includes(item.kind)) {
    if (["pending", "awaiting_confirmation"].includes(item.status)) actions.push("payment");
    if (item.has_phone) actions.push("message_order");
  }
  if (item.kind === "booking") {
    if (item.status === "pending") actions.push("booking_confirm");
    if (["pending", "confirmed"].includes(item.status)) actions.push("booking_cancel");
    if (item.has_phone) actions.push("message_booking");
    if (item.has_venue_phone) actions.push("message_venue");
  }
  if (item.kind === "store") {
    if (["pending", "info_requested"].includes(item.status)) actions.push("store_approve", "store_reject");
    if (item.has_phone) actions.push("message_store");
  }
  if (item.kind === "partner" && item.has_phone) actions.push("message_partner");
  return actions;
}

const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function proposeMovement(command: string, items: Movement[]) {
  const text = fold(command.trim());
  const words = text.match(/^(confirm\w*|cancel\w*|aprov\w*|rejeit\w*|envi\w*)\s+(?:\S+\s+)*?(pagamento|marcacao|loja|mensagem)(?:\s+(?:da|do|de|para|a|o))*\s+(.+)$/u);
  if (!words) return null;
  const [, verb, kind, target] = words;
  const matching = items.flatMap(item => {
    if (!(fold(item.title).includes(target) || item.id === target)) return [];
    return movementActions(item).filter(action =>
      (kind === "pagamento" && verb.startsWith("confirm") && action === "payment") ||
      (kind === "marcacao" && action === (verb.startsWith("confirm") ? "booking_confirm" : verb.startsWith("cancel") ? "booking_cancel" : "")) ||
      (kind === "loja" && action === (verb.startsWith("aprov") ? "store_approve" : verb.startsWith("rejeit") ? "store_reject" : "")) ||
      (kind === "mensagem" && verb.startsWith("envi") && action.startsWith("message_") && action !== "message_venue")
    ).map(action => ({ item, action }));
  });
  const unique = [...new Map(matching.map(match => [match.action + match.item.id, match])).values()];
  return unique.length === 1 ? unique[0] : null;
}
