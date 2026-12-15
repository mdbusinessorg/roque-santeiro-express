import { notFound } from "next/navigation";
import Link from "@/components/ui/native-link";
import { ServiceBooking } from "@/components/store/service-booking";
import { SERVICE_SELECT, type Service } from "@/lib/services";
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
  return (
    <div className="space-y-3 pt-5">
      <Link href="/servicos" className="text-sm font-semibold underline">Todos os serviços</Link>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="card space-y-3 p-4">
          <Link href={`/loja/${service.stores.slug}`} className="text-sm font-semibold underline">{service.stores.name}</Link>
          {service.stores.is_demo && <p className="text-xs text-ink/70">Demonstração · A marcação não garante atendimento presencial.</p>}
          <h1 className="text-2xl font-extrabold">{service.name}</h1>
          <p className="font-semibold">{kz(service.price)} · {service.duration_minutes} min</p>
          <p className="whitespace-pre-line text-sm text-ink/75">{service.description}</p>
          {service.images.length > 0 && <div className="grid grid-cols-2 gap-2">
            {service.images.map((image, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={image} src={image} alt={`${service.name}, imagem ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>}
        </article>
        <ServiceBooking serviceId={id} serviceName={service.name} />
      </div>
    </div>
  );
}
