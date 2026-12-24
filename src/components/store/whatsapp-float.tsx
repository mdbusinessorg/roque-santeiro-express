"use client";

import { useInternalArea } from "@/components/layout/storefront-chrome";

const WA_LINK = "https://wa.me/244926115429?text=" + encodeURIComponent("Olá! Vim do site Roque Santeiro Express e preciso de ajuda.");

export function WhatsAppFloat() {
  const internal = useInternalArea();
  if (internal) return null;
  return (
    <a
      href={WA_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar connosco no WhatsApp"
      className="fixed bottom-[calc(260px+env(safe-area-inset-bottom))] right-3 z-40 grid size-[52px] place-items-center rounded-full bg-[#25d366] text-white shadow-xl shadow-black/20 ring-1 ring-black/5 transition active:scale-90 md:bottom-[92px] md:right-6"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7" aria-hidden="true">
        <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.93L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.67a8.23 8.23 0 1 1-4.2 15.32l-.3-.18-3.1.89.9-3.03-.2-.31a8.23 8.23 0 0 1 6.9-12.69Zm-3.4 4.1c-.19 0-.5.07-.76.35-.26.28-1 .98-1 2.4 0 1.4 1.02 2.76 1.16 2.95.14.19 1.98 3.02 4.79 4.23 2.34 1.01 2.82.81 3.33.76.5-.05 1.63-.67 1.86-1.31.23-.65.23-1.2.16-1.31-.07-.12-.26-.19-.54-.33-.28-.14-1.63-.8-1.88-.9-.25-.09-.44-.13-.62.14-.19.28-.72.9-.88 1.09-.16.19-.32.21-.6.07-.28-.14-1.18-.44-2.25-1.4-.83-.74-1.39-1.65-1.55-1.93-.16-.28-.02-.43.12-.57.13-.12.28-.32.42-.49.14-.16.19-.28.28-.46.09-.19.05-.35-.02-.49-.07-.14-.6-1.51-.85-2.06-.22-.53-.44-.46-.62-.47-.16-.01-.34-.01-.52-.01Z" />
      </svg>
    </a>
  );
}
