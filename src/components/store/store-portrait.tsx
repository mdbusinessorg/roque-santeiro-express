import { Store as StoreIcon } from "lucide-react";
import type { Store } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StorePortrait({ store, className }: { store: Pick<Store, "name" | "logo_url" | "is_official">; className?: string }) {
  const logo = store.logo_url || (store.is_official ? "/logo.png" : null);
  const initials = store.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span className={cn("grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-white bg-stone-100 text-lg font-bold text-stone-800 shadow-sm ring-1 ring-stone-200", className)} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo ? <img src={logo} alt="" className="size-full object-cover object-center" /> : initials}
    </span>
  );
}

export function StoreCover({ banner, photos, icon: Icon = StoreIcon, priority = false }: {
  banner?: string | null; photos?: string[]; icon?: typeof StoreIcon; priority?: boolean;
}) {
  if (banner) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={banner} alt="" fetchPriority={priority ? "high" : undefined} className="h-full w-full object-cover object-center" />;
  }
  const previews = [...new Set(photos?.filter(Boolean))].slice(0, 3);
  return previews.length ? (
    <div className="flex h-full justify-center gap-px" aria-hidden>
      {previews.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" className="h-full min-w-0 flex-1 bg-white object-contain p-2 mix-blend-multiply" />
      ))}
    </div>
  ) : <Icon aria-hidden className="absolute inset-0 m-auto size-10 text-stone-400" />;
}
