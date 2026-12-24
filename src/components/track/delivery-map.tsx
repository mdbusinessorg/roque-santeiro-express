"use client";

import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map } from "leaflet";
import "leaflet/dist/leaflet.css";

type Props = {
  latitude: number;
  longitude: number;
  customer?: { latitude: number; longitude: number } | null;
  open?: boolean;
  label?: string;
};

export function DeliveryMap({ latitude, longitude, customer, open = false, label }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const current = useRef<{ map: Map; rider: CircleMarker; client: CircleMarker | null } | null>(null);
  const point = useRef<[number, number]>([latitude, longitude]);
  const [shown, setShown] = useState(open);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    point.current = [latitude, longitude];
    if (!current.current) return;
    current.current.rider.setLatLng(point.current);
    if (customer) {
      const at: [number, number] = [customer.latitude, customer.longitude];
      if (current.current.client) current.current.client.setLatLng(at);
      current.current.map.fitBounds([point.current, at], { padding: [32, 32], animate: false });
    } else {
      current.current.map.panTo(point.current, { animate: false });
    }
  }, [latitude, longitude, customer]);

  useEffect(() => {
    if (!shown) return;
    let cancelled = false;
    void import("leaflet").then(L => {
      if (cancelled || !node.current) return;
      const map = L.map(node.current, { scrollWheelZoom: false }).setView(point.current, 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).on("tileerror", () => { if (!cancelled) setFailed(true); }).addTo(map);
      const rider = L.circleMarker(point.current, { radius: 9, color: "#fff", weight: 3, fillColor: "#b91c1c", fillOpacity: 1 })
        .bindTooltip("Motoboy", { permanent: false }).addTo(map);
      let client: CircleMarker | null = null;
      if (customer) {
        const at: [number, number] = [customer.latitude, customer.longitude];
        client = L.circleMarker(at, { radius: 8, color: "#fff", weight: 3, fillColor: "#1d4ed8", fillOpacity: 1 })
          .bindTooltip("Você", { permanent: false }).addTo(map);
        map.fitBounds([point.current, at], { padding: [32, 32], animate: false });
      }
      current.current = { map, rider, client };
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; current.current?.map.remove(); current.current = null; };
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shown) return <button type="button" className="btn-ghost min-h-11" onClick={() => setShown(true)}>{label ?? "Ver localização no mapa"}</button>;
  return <>
    <div ref={node} aria-label="Mapa com a localização do motoboy e do cliente" className="relative isolate z-0 h-64 w-full min-w-0 overflow-hidden rounded-xl bg-mist" />
    <p className="mt-1 flex items-center gap-3 text-[11px] text-ink/60">
      <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-red-700" />Motoboy</span>
      {customer && <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-blue-700" />Você</span>}
    </p>
    {failed && <p role="status" className="text-xs text-ink/65">Alguns mapas não puderam ser carregados.</p>}
  </>;
}
