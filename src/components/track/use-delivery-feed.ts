"use client";

import { useEffect, useId, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Delivery, DeliveryEvent } from "@/lib/roque-track";

export function useDeliveryFeed(field: "order_id" | "order_code" | "rider_id" | null, value: string, active: boolean) {
  const [result, setResult] = useState<{ scope: string; rows: Delivery[] }>();
  const [connected, setConnected] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const id = useId();
  const scope = `${field ?? "all"}:${value}`;
  useEffect(() => {
    if (!active) return;
    const sb = supabaseBrowser();
    let alive = true;
    let sequence = 0;
    const refresh = async () => {
      const revision = ++sequence;
      const q = sb.from("roque_deliveries").select("*").order("updated_at", { ascending: false }).limit(100);
      const { data, error: err } = await (field ? q.eq(field, value) : q);
      if (alive && sequence === revision) {
        setError(!!err);
        setResult({scope,rows:err ? [] : data ?? []});
        setLoaded(true);
        setVersion(v => v + 1);
      }
    };
    const channel = sb.channel(`roque-deliveries-${id}`).on("postgres_changes", {
      event: "*", schema: "public", table: "roque_deliveries", ...(field ? { filter: `${field}=eq.${value}` } : {}),
    }, () => void refresh()).subscribe(status => {
      if (!alive) return;
      setConnected(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") void refresh();
    });
    const timer = window.setInterval(() => void refresh(), 15_000);
    void refresh();
    return () => { alive = false; window.clearInterval(timer); void sb.removeChannel(channel); };
  }, [active, field, value, id, scope]);
  return { rows: active && result?.scope === scope ? result.rows : [], loaded: active && loaded && result?.scope === scope, connected: active && connected, error, version };
}

export function useDeliveryEvents(orderId: string | undefined, liveVersion: number) {
  const [events, setEvents] = useState<{ id: string; rows: DeliveryEvent[] }>();
  useEffect(() => {
    if (!orderId) return;
    let current = true;
    void supabaseBrowser().from("roque_delivery_events").select("id,status,created_at").eq("order_id",orderId)
      .order("created_at",{ascending:false}).limit(50).then(({data}) => {
        if (current) setEvents({id:orderId,rows:data??[]});
      });
    return () => { current = false; };
  }, [orderId, liveVersion]);
  return events && events.id === orderId ? events.rows : [];
}
