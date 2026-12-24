import { sqlq } from "./sql.mjs";
const [r] = await sqlq("select pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure) as d");
const def = r.d.replace(/\r/g, "");
const i = def.indexOf("insert into orders");
console.log(JSON.stringify(def.slice(i - 200, i + 700)));
const j = def.indexOf("v_number");
console.log("---"); console.log(JSON.stringify(def.slice(j - 100, j + 300)));
