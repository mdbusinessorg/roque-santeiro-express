import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import Link from "@/components/ui/native-link";
import { VenueAvailabilityBadge } from "@/components/store/venue-availability";
import type { VenueAvailability, VenueService } from "@/lib/data/venues";
import { SERVICE_CATEGORIES, slotDate } from "@/lib/services";
import type { Store } from "@/lib/types";
import { kz } from "@/lib/utils";

export function VenueCard({ venue, services, availability }: { venue: Store; services: VenueService[]; availability?: VenueAvailability }) {
  const cover = venue.banner_url || venue.gallery?.[0];
  const type = (venue.venue_type && SERVICE_CATEGORIES[venue.venue_type]) || (services.some(s => s.category === "barbearia") ? "Barbearia" :
    services.some(s => ["salao", "unhas", "maquilhagem", "estetica"].includes(s.category)) ? "Salão de beleza" : "Espaço de serviços");
  const initials = venue.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[8/3] bg-neutral-950">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        {venue.is_demo && <span className="absolute right-3 top-3 rounded-full bg-black/80 px-3 py-1 text-xs font-semibold text-white">Demonstração</span>}
      </div>
      <div className="relative flex flex-1 flex-col gap-3 px-4 pb-4">
        <div className="-mt-6 grid size-14 place-items-center overflow-hidden rounded-full border-[3px] border-white bg-neutral-950 text-sm font-extrabold tracking-widest text-white shadow-md">
          {venue.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={venue.logo_url} alt="" loading="lazy" className="size-full object-cover" />
          ) : <span aria-hidden>{initials}</span>}
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-ink/60">{type}</p>
          <h3 className="mt-1 text-xl font-extrabold leading-tight tracking-tight">{venue.name}</h3>
          {(venue.city || venue.province) && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink/65"><MapPin className="size-4" aria-hidden />{[...new Set([venue.city, venue.province].filter(Boolean))].join(", ")}</p>}
        </div>
        <VenueAvailabilityBadge availability={availability} />
        {!!services.length && <p className="text-sm text-ink/75">{services.length} {services.length === 1 ? "serviço" : "serviços"} · <strong>Desde {kz(Math.min(...services.map(s => s.price)))}</strong></p>}
        {!!availability?.free_today && availability.next_free && <p className="flex items-center gap-1.5 text-xs text-ink/70"><CalendarDays className="size-4" aria-hidden />Próxima vaga: {slotDate(availability.next_free)}</p>}
        <Link href={`/loja/${venue.slug}`} className="btn-primary mt-auto min-h-12 w-full justify-center">Ver espaço e marcar <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
    </article>
  );
}
