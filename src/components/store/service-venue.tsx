import { CalendarDays, Clock3, MapPin, Scissors } from "lucide-react";
import { ServiceList } from "@/components/store/service-list";
import { VenueGallery } from "@/components/store/venue-gallery";
import { VenueAvailabilityBadge } from "@/components/store/venue-availability";
import { StoreCover, StorePortrait } from "@/components/store/store-portrait";
import type { VenueAvailability } from "@/lib/data/venues";
import type { Store } from "@/lib/types";
import { SERVICE_CATEGORIES, venueHours, type Service } from "@/lib/services";

export function ServiceVenue({ store, services, availability }: { store: Store; services: Service[]; availability?: VenueAvailability }) {
  const map = store.address ? encodeURIComponent([store.address, store.city, store.province, "Angola"].filter(Boolean).join(", ")) : null;
  const cover = store.banner_url || store.gallery?.[0];
  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-6 pt-3">
      <header className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="relative h-[7.5rem] overflow-hidden bg-stone-100 sm:h-44">
          <StoreCover banner={cover} icon={Scissors} priority />
          {store.is_demo && <span className="absolute right-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink">Demonstração</span>}
        </div>
        <div className="space-y-3 px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="relative -mt-8 flex flex-wrap items-end justify-between gap-2">
            <StorePortrait store={store} className="size-[4.5rem] sm:size-20" />
            {store.venue_type && <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">{SERVICE_CATEGORIES[store.venue_type]}</span>}
          </div>
          <h1 className="break-words text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-3xl">{store.name}</h1>
          <VenueAvailabilityBadge availability={availability} />
          {store.description && <p className="text-sm text-ink/75">{store.description}</p>}
          {store.is_demo && <p className="text-xs text-ink/65">Esta página demonstra como funciona a marcação para futuros parceiros.</p>}
          <a href="#servicos" className="btn-primary min-h-11"><CalendarDays aria-hidden className="size-4" />Ver serviços e marcar</a>
        </div>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section id="servicos" className="scroll-mt-[calc(11rem+env(safe-area-inset-top))]">
          <h2 className="mb-3 text-xl font-extrabold">Serviços e marcações</h2>
          {services.length ? <ServiceList services={services} actionLabel="Marcar" /> : <p className="card p-4 text-sm">Sem serviços para marcar de momento.</p>}
        </section>
        <section className="card space-y-3 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><MapPin aria-hidden className="size-5" />Localização</h2>
          <p className="flex items-center gap-2 text-sm font-semibold"><Clock3 aria-hidden className="size-4 shrink-0" />{venueHours(store.opening_days, store.opening_from, store.opening_until)}</p>
          {map ? <>
            <p className="text-sm">{store.address}</p>
            <iframe loading="lazy" referrerPolicy="no-referrer" src={`https://maps.google.com/maps?q=${map}&output=embed`} title={`Localização: ${store.name}`} className="aspect-video w-full rounded-xl border-0" />
            <a href={`https://www.google.com/maps/search/?api=1&query=${map}`} target="_blank" rel="noreferrer" className="btn-ghost min-h-11">Abrir no mapa</a>
          </> : <p className="text-sm text-ink/70">Morada confirmada pelo WhatsApp após a marcação</p>}
        </section>
      </div>
      {!!store.gallery?.length && <section className="card space-y-3 p-4 sm:p-5">
        <h2 className="text-xl font-extrabold">{store.is_demo ? "Trabalhos feitos · Fotos de referência" : "Trabalhos feitos"}</h2>
        <VenueGallery name={store.name} photos={store.gallery} />
        {store.gallery_credits && <p className="whitespace-pre-line break-all text-xs text-ink/65">{store.gallery_credits}</p>}
      </section>}
    </div>
  );
}
