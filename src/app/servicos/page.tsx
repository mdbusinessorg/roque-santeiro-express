import { ServiceExplorer } from "@/components/store/service-explorer";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { isMissingServiceSchema, SERVICE_SELECT, type Service } from "@/lib/services";
import { supabasePublic } from "@/lib/supabase/server";

export const metadata = pageMetadata("Serviços em Angola — barbearia, salão, maquilhagem", "Agende online barbearia, salão de beleza, maquilhagem, unhas e outros serviços no Roque Santeiro Express.", "/servicos");
export const revalidate = 60;

export default async function ServicesPage() {
  const { data, error } = await supabasePublic().from("services").select(SERVICE_SELECT).eq("active", true).order("name");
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
