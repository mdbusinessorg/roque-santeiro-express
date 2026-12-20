"use client";

import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map } from "leaflet";
import "leaflet/dist/leaflet.css";

export function DeliveryMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const node = useRef<HTMLDivElement>(null);
  const current = useRef<{ map: Map; marker: CircleMarker } | null>(null);
  const point = useRef<[number, number]>([latitude, longitude]);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    point.current = [latitude, longitude];
    current.current?.marker.setLatLng(point.current);
    current.current?.map.panTo(point.current, { animate: false });
  }, [latitude, longitude]);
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
      const marker = L.circleMarker(point.current, { radius: 9, color: "#fff", weight: 3, fillColor: "#b91c1c", fillOpacity: 1 }).addTo(map);
      current.current = {map,marker};
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; current.current?.map.remove(); current.current = null; };
  }, [shown]);
  if (!shown) return <button type="button" className="btn-ghost min-h-11" onClick={() => setShown(true)}>Ver localização no mapa</button>;
  return <><div ref={node} aria-label="Mapa da última localização do motoboy" className="relative isolate z-0 h-64 w-full min-w-0 overflow-hidden rounded-xl bg-mist" />
    {failed && <p role="status" className="text-xs text-ink/65">Alguns mapas não puderam ser carregados.</p>}</>;
}
