import { Catalog, type CatalogParams } from "@/components/store/catalog";
import { TrackEvent } from "@/components/tracking/track-event";
import Link from "@/components/ui/native-link";
import { isRoqueBrandSearch, ROQUE_STORE_SLUG } from "@/lib/brand-search";

export const metadata = { title: "Pesquisa", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<CatalogParams> }) {
  const sp = await searchParams;
  const brand = isRoqueBrandSearch(sp.q);
  return (
    <div className="pt-5">
      <h1 className="mb-3 px-1 text-xl font-extrabold tracking-tight sm:text-2xl">
        {sp.q ? <>Resultados para “{sp.q}”</> : sp.ofertas === "1" ? "Ofertas relâmpago" : "Todos os produtos"}
      </h1>
      {sp.q && <TrackEvent name="Search" data={{ search_string: sp.q }} kind="search" query={sp.q} />}
      {brand && <Link href={`/loja/${ROQUE_STORE_SLUG}`} className="card mb-4 flex items-center justify-between gap-4 p-4 font-bold">
        Roque Santeiro Express <span className="text-sm font-semibold">Visitar loja oficial →</span>
      </Link>}
      <Catalog base="/pesquisa" sp={sp} storeSlug={brand ? ROQUE_STORE_SLUG : undefined} />
    </div>
  );
}
