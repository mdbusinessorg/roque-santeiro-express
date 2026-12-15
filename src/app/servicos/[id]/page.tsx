import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin } from "lucide-react";
import Link from "@/components/ui/native-link";
import { ServiceBooking } from "@/components/store/service-booking";
import { serviceDescription, SERVICE_SELECT, type Service } from "@/lib/services";
import { getVenueAvailability } from "@/lib/data/venues";
import { getStore } from "@/lib/data/queries";
import { VenueAvailabilityBadge } from "@/components/store/venue-availability";
import { supabasePublic } from "@/lib/supabase/server";
import { kz } from "@/lib/utils";
import { cache } from "react";

const getService = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabasePublic().from("services").select(SERVICE_SELECT).eq("id", id).eq("active", true).maybeSingle();
  return data as unknown as Service | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const service = await getService((await params).id);
  return { title: service?.name ?? "Agendar serviço", ...(service?.stores.is_demo ? { robots: { index: false } } : {}) };
}

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const service = await getService(id);
  if (!service) notFound();
  const [venue, availability] = await Promise.all([getStore(service.stores.slug), getVenueAvailability([service.store_id])]);
  const { paragraphs, credits } = serviceDescription(service.description);
  const demo = service.stores.is_demo;
  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-[env(safe-area-inset-bottom)] pt-4">
      <Link href="/servicos" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold"><ArrowLeft className="size-4" aria-hidden />Todos os serviços</Link>
      <article className="card overflow-hidden">
        {service.images.length > 0 && <figure>
          <div className="grid gap-1 bg-neutral-100">
            {service.images.map((image, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={image} src={image} alt={`${service.name}, imagem ${i + 1}`} fetchPriority={i === 0 ? "high" : undefined} loading={i > 0 ? "lazy" : undefined} className="aspect-[16/10] max-h-[28rem] w-full object-cover" />
            ))}
          </div>
          {!!credits.length && <figcaption className="border-b border-line px-4 py-2 text-xs leading-relaxed text-ink/65">{credits.map(credit => <p key={credit}>{credit}</p>)}</figcaption>}
        </figure>}
        <div className="space-y-3 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/loja/${service.stores.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-neutral-100 px-3 text-sm font-semibold">{service.stores.name}</Link>
            <VenueAvailabilityBadge availability={availability[service.store_id]} />
          </div>
          {demo && <p className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-950">Demonstração · Sem garantia de atendimento</p>}
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{service.name}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <strong className="rounded-full bg-neutral-950 px-3 py-2 text-sm text-white">{kz(service.price)}</strong>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-2 text-sm font-semibold"><Clock className="size-4" aria-hidden />{service.duration_minutes} min</span>
          </div>
          <a href="#agendar" className="btn-primary min-h-12 w-full justify-center sm:w-fit"><CalendarDays className="size-4" aria-hidden />Ver horários e agendar</a>
        </div>
      </article>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="card space-y-5 p-4 sm:p-6">
          <section className="space-y-2">
            <h2 className="text-lg font-bold">Sobre o serviço</h2>
            {paragraphs.map((paragraph, i) => <p key={i} className="text-sm leading-relaxed text-ink/75">{paragraph}</p>)}
          </section>
          <section className="space-y-2 border-t border-line pt-4">
            <h2 className="text-lg font-bold">Bom saber</h2>
            <p className="flex items-start gap-2 text-sm"><Clock className="size-4 shrink-0" aria-hidden />Duração prevista: {service.duration_minutes} min</p>
            <p className="flex items-start gap-2 text-sm"><MapPin className="size-4 shrink-0" aria-hidden />{venue?.address || "Morada confirmada pelo WhatsApp"}</p>
            <p className="text-sm text-ink/70">A marcação não cobra online. Confirme o pagamento com o espaço.</p>
          </section>
        </div>
        <div id="agendar" className="scroll-mt-[calc(11rem+env(safe-area-inset-top))]"><ServiceBooking serviceId={id} serviceName={service.name} /></div>
      </div>
    </div>
  );
}
