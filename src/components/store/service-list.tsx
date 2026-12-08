import Link from "@/components/ui/native-link";
import type { Service } from "@/lib/services";
import { kz } from "@/lib/utils";

export function ServiceList({ services, showStore = false }: { services: Service[]; showStore?: boolean }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {services.map((service) => (
      <article key={service.id} className="card flex flex-col overflow-hidden">
        {service.images[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={service.images[0]} alt={service.name} className="aspect-video w-full object-cover" />
        )}
        <div className="flex flex-1 flex-col gap-2 p-4">
          {showStore && <p className="text-sm text-ink/70">{service.stores.name}</p>}
          <h3 className="text-lg font-bold">{service.name}</h3>
          <p className="text-sm">{kz(service.price)} · {service.duration_minutes} min</p>
          <Link href={`/servicos/${service.id}`} className="btn-primary mt-auto min-h-11">Agendar</Link>
        </div>
      </article>
    ))}
  </div>;
}
