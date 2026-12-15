"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";

export function VenueGallery({ photos, name }: { photos: string[]; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {photos.map((photo, index) => (
          <button key={`${index}-${photo}`} type="button" aria-label={`Ampliar fotografia ${index + 1}`} className="aspect-square overflow-hidden rounded-xl bg-mist focus-visible:outline-2" onClick={() => { setSelected(index); dialog.current?.showModal(); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
      <dialog ref={dialog} aria-label={`Galeria: ${name}`} className="m-auto w-[calc(100%-2rem)] max-w-3xl rounded-2xl bg-neutral-950 p-3 text-white backdrop:bg-black/75">
        <form method="dialog" className="mb-2 flex justify-end"><button aria-label="Fechar fotografia" className="grid size-11 place-items-center rounded-full bg-white/15"><X aria-hidden size={20} /></button></form>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[selected]} alt={`${name} — fotografia ${selected + 1}`} className="max-h-[75dvh] w-full object-contain" />
      </dialog>
    </>
  );
}
