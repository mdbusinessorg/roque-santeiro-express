import Link from "@/components/ui/native-link";
import { ChevronRight, Clock } from "lucide-react";
import { SERVICE_CATEGORIES, type Service } from "@/lib/services";
import { kz } from "@/lib/utils";

export function ServiceList({ services, showStore = false, actionLabel = "Agendar" }: { services: Service[]; showStore?: boolean; actionLabel?: string }) {
  const groups = Object.keys(SERVICE_CATEGORIES)
    .map((key) => [key, services.filter((service) => (service.category ?? "outro") === key)] as const)
    .filter(([, rows]) => rows.length);
  return <div className="space-y-5">
    {groups.map(([key, rows]) => (
      <section key={key} aria-label={SERVICE_CATEGORIES[key]}>
        <h3 className="mb-1.5 px-4 text-[12px] font-semibold uppercase tracking-wide text-ink/50">{SERVICE_CATEGORIES[key]}</h3>
        <ul className="overflow-hidden rounded-[1.4rem] border border-line bg-white shadow-[0_18px_40px_-34px_rgba(24,24,27,0.45)]">
          {rows.map((service, index) => (
            <li key={service.id} className={index ? "border-t border-line" : undefined}>
              <Link href={`/servicos/${service.id}`} className="flex min-h-[76px] items-center gap-3 p-3 transition active:bg-neutral-900/[0.04]">
                {service.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={service.images[0]} alt="" loading="lazy" className="size-14 shrink-0 rounded-2xl object-cover" />
                ) : <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-neutral-900/[0.05] text-lg font-bold text-ink/50">{service.name.charAt(0)}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{service.name}</span>
                  {showStore && <span className="block truncate text-xs text-ink/55">{service.stores.name}</span>}
                  <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink/60"><Clock className="size-3.5" aria-hidden />{service.duration_minutes} min · <b className="font-bold text-ink">{kz(service.price)}</b></span>
                </span>
                <span className="inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-full bg-neutral-950 pl-4 pr-2.5 text-[13px] font-bold text-white">{actionLabel}<ChevronRight className="size-4" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>;
}
