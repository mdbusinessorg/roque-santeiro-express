import { NextResponse } from "next/server";
import { getProducts } from "@/lib/data/queries";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const page = Math.min(50, Math.max(1, Number(sp.get("pagina")) || 1));
  const { products, total } = await getProducts({
    q: sp.get("q") || undefined,
    storeSlug: sp.get("loja") || undefined,
    category: sp.get("categoria") || undefined,
    sort: sp.get("ordem") || undefined,
    deals: sp.get("ofertas") === "1",
    noServices: sp.get("semServicos") === "1",
    min: Number(sp.get("min")) || undefined,
    max: Number(sp.get("max")) || undefined,
    page,
    limit: 20,
  });
  return NextResponse.json({ products, total }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } });
}
