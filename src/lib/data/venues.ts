import { supabasePublic } from "@/lib/supabase/server";

export type VenueAvailability = { store_id: string; free_today: number; next_free: string | null };

export async function getVenueAvailability(storeIds: string[]) {
  if (!storeIds.length) return {};
  const { data } = await supabasePublic().rpc("venue_availability", { p_stores: storeIds });
  return Object.fromEntries(((data ?? []) as VenueAvailability[]).map((venue) => [venue.store_id, venue])) as Record<string, VenueAvailability | undefined>;
}
