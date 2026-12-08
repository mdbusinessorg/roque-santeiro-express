import { ServiceList } from "@/components/store/service-list";
import { pageMetadata } from "@/lib/seo";
import { isMissingServiceSchema, SERVICE_SELECT, type Service } from "@/lib/services";
import { supabasePublic } from "@/lib/supabase/server";

export const metadata = pageMetadata("Serviços", "Conheça e agende serviços de lojas no Roque Santeiro Express.", "/servicos");
export const revalidate = 60;

export default async function ServicesPage() {
  const { data, error } = await supabasePublic().from("services").select(SERVICE_SELECT).eq("active", true).order("name");
  const services = (data ?? []) as unknown as Service[];
  return (
    <section className="pt-5">
      <h1 className="text-2xl font-extrabold">Serviços</h1>
      <p className="mb-4 mt-1 text-sm text-ink/70">Escolha um serviço e marque um horário com a Roque.</p>
      {error && !isMissingServiceSchema(error) ? <p className="card p-5">Os serviços estão temporariamente indisponíveis.</p> : !services.length ? <p className="card p-5">Ainda não há serviços disponíveis para agendamento.</p> : <ServiceList services={services} showStore />}
    </section>
  );
}
