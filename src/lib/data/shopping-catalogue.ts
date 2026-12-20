import { unstable_cache } from "next/cache";
import { supabasePublic } from "@/lib/supabase/server";
import { PRODUCT_SELECT, type Product } from "@/lib/types";

export const getPublicShoppingCatalogue = unstable_cache(async () => {
  const sb = supabasePublic();
  const products: Product[] = [];
  const size = 250;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await sb.from("products").select(PRODUCT_SELECT)
      .eq("status", "active").eq("stores.status", "approved").eq("stores.is_demo", false)
      .order("id").range(offset, offset + size - 1);
    if (error) throw new Error("Não foi possível carregar o catálogo público.", { cause: error });
    products.push(...data as Product[]);
    if (data.length < size) return products;
  }
}, ["public-shopping-catalogue"], { revalidate: 300 });
