"use client";

import { forwardRef, type AnchorHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { canNavigateWithMusic } from "@/lib/music-navigation";

type Href = string | { pathname?: string; query?: Record<string, string | number | undefined> };
type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: Href; prefetch?: boolean | null; replace?: boolean; scroll?: boolean };

function toUrl(h: Href): string {
  if (typeof h === "string") return h;
  const q = Object.entries(h.query ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
  return (h.pathname ?? "") + (q ? `?${q}` : "");
}

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, replace, scroll, onClick, ...rest }, ref) {
  void _p;
  const router = useRouter();
  const url = toUrl(href);
  return <a ref={ref} href={url} {...rest} onClick={(event) => {
    onClick?.(event);
    const anchor = event.currentTarget;
    if (!document.documentElement.hasAttribute("data-site-music-playing") || !canNavigateWithMusic(
      url, window.location.href, event, anchor.target, anchor.hasAttribute("download"),
    )) return;
    event.preventDefault();
    if (replace) router.replace(url, { scroll });
    else router.push(url, { scroll });
  }} />;
});

export default Link;
