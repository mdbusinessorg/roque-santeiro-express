import Link from "@/components/ui/native-link";
import { pageMetadata } from "@/lib/seo";
import { isMissingServiceSchema, SERVICE_SELECT, type Service } from "@/lib/services";
import { supabasePublic } from "@/lib/supabase/server";
import { kz } from "@/lib/utils";

export const metadata = pageMetadata("Serviços", "Conheça e agende serviços de lojas no Roque Santeiro Express.", "/servicos");
export const revalidate = 60;

export default async function ServicesPage() {
  const { data, error } = await supabasePublic().from("services").select(SERVICE_SELECT).eq("active", true).order("name");
  const services = (data ?? []) as unknown as Service[];
  return (
    <section className="pt-5">
      <h1 className="text-2xl font-extrabold">Serviços</h1>
      <p className="mb-4 mt-1 text-sm text-ink/70">Escolha um serviço e marque um horário com a Roque.</p>
      {error && !isMissingServiceSchema(error) ? <p className="card p-5">Os serviços estão temporariamente indisponíveis.</p> : !services.length ? <p className="card p-5">Ainda não há serviços disponíveis para agendamento.</p> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <article key={service.id} className="card flex flex-col overflow-hidden">
              {service.images[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={service.images[0]} alt={service.name} className="aspect-video w-full object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-2 p-4">
                <p className="text-sm text-ink/70">{service.stores.name}</p>
                <h2 className="text-lg font-bold">{service.name}</h2>
                <p className="text-sm">{kz(service.price)} · {service.duration_minutes} min</p>
                <Link href={`/servicos/${service.id}`} className="btn-primary mt-auto min-h-11">Agendar</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
