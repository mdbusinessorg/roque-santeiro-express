type Click = Pick<MouseEvent, "button" | "defaultPrevented" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">;

export function canNavigateWithMusic(href: string, current: string, click: Click, target: string, download: boolean) {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey
    || download || (target && target.toLowerCase() !== "_self") || !href.startsWith("/")) return false;
  const from = new URL(current);
  const to = new URL(href, from);
  return to.origin === from.origin && !href.startsWith("//") && !to.pathname.startsWith("/api/")
    && (to.pathname !== from.pathname || to.search !== from.search);
}
