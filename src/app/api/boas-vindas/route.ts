import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function welcomeHtml(name: string) {
  const n = escapeHtml(name || "cliente");
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f6f3ee;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="background:linear-gradient(135deg,#0e3a2f,#14532d);border-radius:20px 20px 0 0;padding:28px 24px;text-align:center">
      <p style="margin:0;color:#fef3c7;font-size:22px;font-weight:bold;letter-spacing:.3px">Roque Santeiro Express</p>
      <p style="margin:6px 0 0;color:#d1fae5;font-size:13px">O mercado inteiro num só lugar</p>
    </div>
    <div style="background:#ffffff;padding:28px 24px;border-radius:0 0 20px 20px;border:1px solid #e7e2d9;border-top:none">
      <h1 style="margin:0 0 12px;font-size:20px;color:#1c1917">Bem-vindo, ${n}!</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#44403c">A sua conta foi criada com sucesso. Agora pode comprar em dezenas de lojas de Luanda — tecnologia, moda, beleza, casa e muito mais — com uma única entrega.</p>
      <ul style="margin:0 0 18px;padding:0 0 0 18px;font-size:14px;line-height:1.8;color:#44403c">
        <li>Pagamento simples por Multicaixa Express ou transferência</li>
        <li>Uma só entrega, mesmo comprando em várias lojas</li>
        <li>Acompanhe a encomenda em tempo real com o Roque Track</li>
      </ul>
      <div style="text-align:center;margin:24px 0">
        <a href="https://roquesanteiroexpress.com" style="display:inline-block;background:#14532d;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 32px;border-radius:999px">Começar a comprar</a>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#78716c">Dúvidas? Fale connosco no WhatsApp <a href="https://wa.me/244926115429" style="color:#14532d;font-weight:bold">926 115 429</a>.</p>
    </div>
    <p style="text-align:center;font-size:11px;color:#a8a29e;padding:16px 8px">Roque Santeiro Express · Luanda, Angola<br>Recebeu este email porque criou uma conta em roquesanteiroexpress.com</p>
  </div>
</body>
</html>`;
}

export async function POST(req: Request) {
  const hookSecret = process.env.WELCOME_HOOK_SECRET;
  if (!hookSecret || req.headers.get("x-hook-secret") !== hookSecret) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "brevo não configurada" }, { status: 500 });

  let body: { email?: string; name?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "json inválido" }, { status: 400 }); }
  const email = (body.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "email inválido" }, { status: 400 });
  }
  const name = (body.name ?? "").split(" ")[0].slice(0, 60);

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { email: "ola@roquesanteiroexpress.com", name: "Roque Santeiro Express" },
      to: [{ email, name: name || undefined }],
      subject: `Bem-vindo à Roque Santeiro Express${name ? ", " + name : ""}!`,
      htmlContent: welcomeHtml(name),
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("brevo falhou", res.status, detail.slice(0, 200));
    return NextResponse.json({ error: "falha no envio" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
