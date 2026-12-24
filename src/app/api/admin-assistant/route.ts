import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { actionLabels, movementLabels, proposeMovement, type MovementFeed } from "@/lib/admin-assistant";

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

async function authorize(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return { error: json({ error: "Inicie sessão." }, 401) };
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return { error: json({ error: "Inicie sessão novamente." }, 401) };
  const access = await db.rpc("is_roque_admin");
  if (access.data !== true) return { error: json({ error: "Sem permissão." }, 403) };
  return { db };
}

async function summarize(counts: Record<string, number>) {
  const countsText = Object.entries(counts).map(([kind, n]) => `${movementLabels[kind]}: ${n}`).join("; ");
  if (!countsText) return "Não há movimentos novos desde a última consulta.";
  const fallback = `Novos movimentos desde a última consulta — ${countsText}.`;
  if (!process.env.GROQ_API_KEY) return fallback;
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(4000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({ model: process.env.GROQ_MODEL || "llama-3.1-8b-instant", max_completion_tokens: 120,
        messages: [{ role: "system", content: "Resume estes totais de actividade em português de Angola, numa frase curta. Mantém os números exactos e não inventes informações." }, { role: "user", content: countsText }] }),
    });
    if (response.ok) {
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) return content.trim().slice(0, 500);
    }
  } catch {}
  return fallback;
}


const CASH_KINDS: Record<string, string[]> = {
  sale: ["vendi", "venda", "vendemos", "saiu", "vendido"],
  income: ["entrada", "entrou", "recebi", "recebemos", "recebimento"],
  expense: ["gastei", "gasto", "pagamento de", "paguei", "despesa", "saiu caixa"],
  purchase: ["comprei", "compra", "compramos", "stock", "mercadoria", "reposicao", "repusemos"],
};

function parseCashCommand(command: string): { kind: string; amount: number; note: string } | null {
  const text = command.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const read = (raw: string) => Number(raw.replace(/[\s.]/g, "").replace(",", "."));
  const afterPor = text.match(/por\s+(\d(?:[\d\s.,]*\d)?)/);
  const explicit = text.match(/(\d(?:[\d\s.,]*\d)?)\s*(?:kz|kwanzas?|aoa)/);
  let amount = 0;
  if (explicit) amount = read(explicit[1]);
  else if (afterPor) amount = read(afterPor[1]);
  else {
    const all = [...text.matchAll(/\d(?:[\d\s.,]*\d)?/g)].map((m) => read(m[0])).filter((n) => n > 0);
    amount = all.length ? Math.max(...all) : 0;
  }
  if (!amount || amount <= 0) return null;
  let kind = "";
  for (const [k, verbs] of Object.entries(CASH_KINDS)) {
    if (verbs.some((v) => text.includes(v))) { kind = k; break; }
  }
  if (!kind) return null;
  return { kind, amount, note: command.trim().slice(0, 300) };
}

export async function GET(req: Request) {
  const auth = await authorize(req);
  if (auth.error) return auth.error;
  const query = new URL(req.url).searchParams;
  const before = query.get("before");
  const kind = query.get("kind");
  const id = query.get("id");
  const countOnly = query.has("count");
  if (before && (!Number.isFinite(Date.parse(before)) || !kind || !Object.hasOwn(movementLabels, kind) || !id || !uuid.test(id))) return json({ error: "Página inválida." }, 400);
  const { data, error } = await auth.db.rpc("admin_assistant_feed", { p_before: before, p_kind: kind, p_id: id, p_count_only: countOnly });
  if (error) return json({ error: "Não foi possível carregar a actividade." }, 500);
  const feed = data as MovementFeed;
  return json({ ...feed, summary: countOnly || before || query.has("preview") ? null : await summarize(feed.counts) });
}

export async function POST(req: Request) {
  const auth = await authorize(req);
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => null);
  if (body?.type === "seen" && typeof body.checked === "string" && Number.isFinite(Date.parse(body.checked))) {
    const { error } = await auth.db.rpc("admin_assistant_mark_seen", { p_checked: body.checked });
    return error ? json({ error: "Não foi possível marcar a actividade como lida." }, 500) : json({ ok: true });
  }
  if (body?.type === "propose" && typeof body.command === "string" && body.command.length <= 300) {
    const { data, error } = await auth.db.rpc("admin_assistant_feed");
    if (error) return json({ error: "Não foi possível consultar a actividade." }, 500);
    return json({ proposal: proposeMovement(body.command, (data as MovementFeed).items) });
  }
  if (body?.type === "cash_propose" && typeof body.command === "string" && body.command.length <= 300) {
    let parsed = parseCashCommand(body.command);
    if (!parsed && process.env.GROQ_API_KEY) {
      try {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST", signal: AbortSignal.timeout(6000),
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
          body: JSON.stringify({ model: "llama-3.1-8b-instant", max_completion_tokens: 150, temperature: 0,
            messages: [
              { role: "system", content: "Extrai um movimento de caixa de uma frase em português de Angola. Responde só JSON válido: {\"kind\": \"sale\"|\"income\"|\"expense\"|\"purchase\", \"amount\": número em kwanzas sem separadores, \"note\": descrição curta}. kind: sale=venda na loja, income=outra entrada de dinheiro, expense=gasto/despesa, purchase=compra de stock/mercadoria. Se não perceberes o valor ou o tipo, responde {\"kind\": \"\"}. " },
              { role: "user", content: body.command },
            ], response_format: { type: "json_object" } }),
        });
        if (response.ok) {
          const data = await response.json();
          const out = JSON.parse(String(data.choices?.[0]?.message?.content ?? "{}"));
          const amount = Number(out.amount);
          if (["sale", "income", "expense", "purchase"].includes(out.kind) && amount > 0) parsed = { kind: out.kind, amount, note: String(out.note ?? body.command).slice(0, 300) };
        }
      } catch {}
    }
    return json({ cash: parsed });
  }
  if (body?.type === "cash_record" && ["sale", "income", "expense", "purchase"].includes(body.kind) && Number(body.amount) > 0) {
    const { data, error } = await auth.db.rpc("record_cash_movement", { p_kind: body.kind, p_amount: Number(body.amount), p_note: typeof body.note === "string" ? body.note.slice(0, 300) : "" });
    if (error) return json({ error: "Não foi possível registar o movimento." }, 500);
    return json({ ok: true, id: data });
  }
  if (body?.type !== "approve" || typeof body.action !== "string" || !Object.hasOwn(actionLabels, body.action) || typeof body.id !== "string" || !uuid.test(body.id)) return json({ error: "Pedido inválido." }, 400);
  const { data, error } = await auth.db.rpc("admin_assistant_approve", { p_action: body.action, p_id: body.id, p_note: typeof body.note === "string" ? body.note.slice(0, 500) : null });
  if (error) return json({ error: error.code === "P0001" ? error.message : "Não foi possível executar a acção." }, 409);
  const message = data ? JSON.parse(data as string) as { phone: string; text: string } : null;
  return json({ url: message ? `https://wa.me/${message.phone}?text=${encodeURIComponent(message.text)}` : null });
}
