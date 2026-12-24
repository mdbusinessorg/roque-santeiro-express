"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BottomNav } from "@/components/layout/bottom-nav";

const INTERNAL = ["/admin", "/motoboy", "/vendedor"];

export function useInternalArea() {
  const path = usePathname() ?? "";
  return INTERNAL.some((p) => path === p || path.startsWith(p + "/"));
}

export function StorefrontChrome({ christmas, children }: { christmas: boolean; children: React.ReactNode }) {
  const internal = useInternalArea();
  if (internal) return <main className="mx-auto w-full max-w-7xl px-3 pb-6 sm:px-5">{children}</main>;
  return (
    <>
      <Header christmas={christmas} />
      <main className="mx-auto w-full max-w-7xl px-3 pb-28 sm:px-5 md:pb-12">{children}</main>
      <Footer />
      <BottomNav />
    </>
  );
}
