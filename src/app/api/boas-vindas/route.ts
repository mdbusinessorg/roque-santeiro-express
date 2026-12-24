import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function welcomeHtml(name: string) {
  const n = escapeHtml(name || "cliente");
  const feature = (cor: string, titulo: string, texto: string) => `
        <tr><td style="padding:6px 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #d1fae5;border-radius:14px">
            <tr>
              <td width="8" style="background:${cor};border-radius:14px 0 0 14px"></td>
              <td style="padding:14px 16px">
                <p style="margin:0;font-size:14px;font-weight:bold;color:#1c1917">${titulo}</p>
                <p style="margin:3px 0 0;font-size:13px;line-height:1.5;color:#57534e">${texto}</p>
              </td>
            </tr>
          </table>
        </td></tr>`;
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2efe9;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:580px;margin:0 auto;padding:20px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#052e22,#14532d 60%,#166534);border-radius:24px 24px 0 0">
      <tr><td style="padding:34px 24px 28px;text-align:center">
        <img src="https://roquesanteiroexpress.com/logo.png" width="76" height="76" alt="Roque Santeiro Express" style="display:inline-block;border-radius:20px;background:#ffffff;padding:6px">
        <p style="margin:14px 0 0;color:#fef3c7;font-size:24px;font-weight:bold;letter-spacing:.3px">Roque Santeiro Express</p>
        <p style="margin:6px 0 0;color:#a7f3d0;font-size:13px;letter-spacing:.4px">O mercado inteiro num só lugar · Luanda</p>
      </td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e7e2d9;border-top:none">
      <tr><td style="padding:30px 26px 8px">
        <p style="margin:0;font-size:22px;font-weight:bold;color:#1c1917">Bem-vindo, ${n}!</p>
        <p style="margin:10px 0 0;font-size:15px;line-height:1.65;color:#44403c">A sua conta foi criada com sucesso. A partir de agora compra em dezenas de lojas de Luanda — tecnologia, moda, beleza, casa e muito mais — e recebe <strong>tudo numa única entrega</strong>.</p>
      </td></tr>
      <tr><td style="padding:14px 26px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${feature("#16a34a", "Pagamento simples", "Multicaixa Express, PayPay ou transferência — confirmação rápida.")}
          ${feature("#ca8a04", "Uma só entrega", "Mesmo comprando em várias lojas, paga uma única entrega de 3 800 Kz.")}
          ${feature("#2563eb", "Roque Track", "Acompanhe a encomenda em tempo real no mapa até à sua porta.")}
          ${feature("#dc2626", "Ofertas de Natal", "Os presentes da época reunidos numa fila especial na página inicial.")}
        </table>
      </td></tr>
      <tr><td style="padding:22px 26px 8px;text-align:center">
        <a href="https://roquesanteiroexpress.com" style="display:inline-block;background:linear-gradient(135deg,#14532d,#166534);color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:15px 44px;border-radius:999px">Começar a comprar</a>
      </td></tr>
      <tr><td style="padding:20px 26px 26px;text-align:center">
        <p style="margin:0;font-size:13px;line-height:1.6;color:#78716c">Precisa de ajuda? Fale connosco no WhatsApp<br><a href="https://wa.me/244926115429" style="color:#16a34a;font-weight:bold;font-size:15px;text-decoration:none">926 115 429</a></p>
      </td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0c1f17;border-radius:0 0 24px 24px">
      <tr><td style="padding:18px 24px;text-align:center">
        <p style="margin:0;font-size:11px;line-height:1.6;color:#6ee7b7">Roque Santeiro Express · Luanda, Angola</p>
        <p style="margin:4px 0 0;font-size:10px;color:#4b6658">Recebeu este email porque criou uma conta em roquesanteiroexpress.com</p>
      </td></tr>
    </table>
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
      sender: { email: "suporte@roquesanteiroexpress.com", name: "Suporte Roque Santeiro" },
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
