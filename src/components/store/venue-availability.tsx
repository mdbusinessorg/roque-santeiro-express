import type { VenueAvailability } from "@/lib/data/venues";
import { slotDate } from "@/lib/services";

export function VenueAvailabilityBadge({ availability }: { availability?: VenueAvailability }) {
  if (!availability) return null;
  const free = availability.free_today;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${free === 0 ? "bg-red-100 text-red-900" : free <= 3 ? "bg-amber-100 text-amber-950" : "bg-emerald-100 text-emerald-900"}`}>
        {free === 0 ? "Cheio hoje" : free <= 3 ? "Poucas vagas hoje" : "Com vagas hoje"}
      </span>
      {free === 0 && <span className="text-xs text-ink/70">{availability.next_free ? `Próxima vaga: ${slotDate(availability.next_free)}` : "Sem vagas futuras publicadas"}</span>}
    </div>
  );
}
