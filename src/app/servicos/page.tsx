import { ServiceExplorer } from "@/components/store/service-explorer";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { isMissingServiceSchema, SERVICE_SELECT, type Service } from "@/lib/services";
import { supabasePublic } from "@/lib/supabase/server";
import { getVenueAvailability } from "@/lib/data/venues";
import { VenueAvailabilityBadge } from "@/components/store/venue-availability";
import { getStores } from "@/lib/data/queries";

export const metadata = pageMetadata("Serviços em Angola — barbearia, salão, maquilhagem", "Agende online barbearia, salão de beleza, maquilhagem, unhas e outros serviços no Roque Santeiro Express.", "/servicos");
export const revalidate = 60;

export default async function ServicesPage() {
  const [{ data, error }, stores] = await Promise.all([supabasePublic().from("services").select(SERVICE_SELECT).eq("active", true).order("name"), getStores()]);
  const venues = stores.filter((s) => s.store_type === "servicos");
  const availability = await getVenueAvailability(venues.map((s) => s.id));
  const services = (data ?? []) as unknown as Service[];
  return (
    <section className="pt-5">
      <div className="card flex items-center gap-4 bg-gradient-to-br from-white to-brand-50 p-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-neutral-950 text-white"><CalendarCheck className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-extrabold">Serviços</h1>
          <p className="mt-0.5 text-sm text-ink/70">Escolha o serviço, o dia e a hora. Marca-se em menos de um minuto.</p>
        </div>
      </div>
      {!!venues.length && <section className="mt-5">
        <h2 className="mb-2 text-xl font-extrabold">Espaços para marcar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {venues.map((venue) => <Link key={venue.id} href={`/loja/${venue.slug}`} className="card flex flex-col items-start gap-2 p-4 hover:border-neutral-900/40">
            {venue.is_demo && <span className="text-xs font-semibold text-ink/65">Demonstração</span>}
            <strong>{venue.name}</strong>
            <VenueAvailabilityBadge availability={availability[venue.id]} />
            <span className="btn-ghost min-h-11">Ver espaço e serviços</span>
          </Link>)}
        </div>
      </section>}
      {error && !isMissingServiceSchema(error) ? <p className="card mt-4 p-5">Os serviços estão temporariamente indisponíveis.</p> : !services.length ? (
        <div className="card mt-4 p-6 text-center">
          <p className="font-semibold">Ainda não há serviços disponíveis para agendamento.</p>
          <p className="mt-1 text-sm text-ink/60">Entretanto, veja os produtos das nossas lojas.</p>
          <Link href="/lojas" className="btn-primary mt-4 inline-flex min-h-11 items-center">Ver lojas</Link>
        </div>
      ) : <ServiceExplorer services={services} />}
    </section>
  );
}
