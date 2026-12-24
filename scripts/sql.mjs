const ref = "jaoisizjlupbkqiepysm";
export async function sqlq(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST", headers: { "Authorization": `Bearer ${process.env.ROQUE_OWNER_SUPABASE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }), signal: AbortSignal.timeout(60000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${text.slice(0, 600)}`);
  return JSON.parse(text);
}
