import { sqlq } from "./sql.mjs";
import { randomBytes } from "node:crypto";

const ref = "jaoisizjlupbkqiepysm";
const token = process.env.ROQUE_OWNER_SUPABASE_TOKEN;

const keysRes = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, {
  headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000),
});
const keys = await keysRes.json();
const service = keys.find((k) => k.name === "service_role")?.api_key;
if (!service) { console.error("no service key", keysRes.status, JSON.stringify(keys).slice(0, 200)); process.exit(1); }

const email = "motoboy@roquesanteiroexpress.com";
const password = "Moto-" + randomBytes(4).toString("hex");
const r = await fetch(`https://${ref}.supabase.co/auth/v1/admin/users`, {
  method: "POST",
  headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: "Motoboy Roque" } }),
});
const user = await r.json();
if (!r.ok && !/already/i.test(JSON.stringify(user))) { console.error("create failed", r.status, JSON.stringify(user).slice(0, 300)); process.exit(1); }

const uid = user.id ?? (await (await fetch(`https://${ref}.supabase.co/auth/v1/admin/users?page=1&per_page=1000`, { headers: { apikey: service, Authorization: `Bearer ${service}` } })).json()).users.find((u) => u.email === email)?.id;
await sqlq(`insert into public.roque_riders(user_id,name,active) values('${uid}','Motoboy Roque',true) on conflict(user_id) do update set active=true, name='Motoboy Roque';`);
console.log(JSON.stringify({ email, password, uid }));
