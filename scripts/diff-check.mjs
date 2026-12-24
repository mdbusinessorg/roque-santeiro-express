import { readFile } from "node:fs/promises";
import { sqlq } from "./sql.mjs";
const [r] = await sqlq("select pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure) as d");
const def = r.d.replace(/\r/g, "");
const sql = (await readFile(new URL("../supabase/migrations/0046_flat_shipping_auto_confirm.sql", import.meta.url), "utf8")).replace(/\r/g, "");
function grab(tag) {
  const start = sql.indexOf(tag + " constant text := $body$") + (tag + " constant text := $body$").length;
  const end = sql.indexOf("$body$;", start);
  return sql.slice(start, end);
}
for (const tag of ["fee_original", "ins_original"]) {
  const orig = grab(tag);
  console.log(tag, "len", orig.length, "found in live def:", def.includes(orig));
  if (!def.includes(orig)) {
    const anchor = tag === "fee_original" ? "v_method :=" : "insert into orders";
    const i = def.indexOf(anchor);
    const live = def.slice(i - 4, i - 4 + orig.length);
    console.log("live:", JSON.stringify(live));
    console.log("mine:", JSON.stringify(orig));
    for (let k = 0; k < Math.min(live.length, orig.length); k++) {
      if (live[k] !== orig[k]) { console.log("first diff at", k, JSON.stringify(live.slice(k - 20, k + 20)), "VS", JSON.stringify(orig.slice(k - 20, k + 20))); break; }
    }
  }
}
