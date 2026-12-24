import { readFile } from "node:fs/promises";
import { sqlq } from "./sql.mjs";

const file = process.argv[2];
const sql = (await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8")).replace(/\r\n/g, "\n");
try {
  const r = await sqlq(sql);
  console.log(file, "applied", JSON.stringify(r).slice(0, 200));
} catch (e) {
  console.error(file, "FAILED", e.message);
  process.exit(1);
}
