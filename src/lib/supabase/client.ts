import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareImage } from "@/lib/images/prepare";
import { resumableUpload } from "./resumable-upload.mjs";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

let client: SupabaseClient | null = null;
const activeUploads = new Map<string, Promise<string>>();
export function supabaseBrowser(): SupabaseClient {
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON);
  return client;
}

export async function uploadMedia(file: File, folder: string, { allowPdf = false, preserveTransparency = false }: { allowPdf?: boolean; preserveTransparency?: boolean } = {}): Promise<string> {
  const sb = supabaseBrowser();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) throw new Error("Precisa de iniciar sessão");
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error("Seleccione um ficheiro até 8 MB.");
  const isPdf = allowPdf && await file.slice(0, 5).text() === "%PDF-";
  const prepared = isPdf ? file : await prepareImage(file, undefined, preserveTransparency);
  const contentType = isPdf ? "application/pdf" : prepared.type;
  const digest = await crypto.subtle.digest("SHA-256", await prepared.arrayBuffer());
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const path = `${u.user.id}/${folder}/${hash}.${isPdf ? "pdf" : contentType === "image/png" ? "png" : "jpg"}`;
  const current = activeUploads.get(path);
  if (current) return current;
  const send = (async () => {
    const { data } = await sb.auth.getSession();
    const session = data.session;
    if (!session || session.user.id !== u.user.id) throw new Error("Precisa de iniciar sessão");
    const storageUrl = new URL(SUPABASE_URL);
    if (storageUrl.hostname.endsWith(".supabase.co")) storageUrl.hostname = storageUrl.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
    storageUrl.pathname = "/storage/v1/upload/resumable";
    let storage: Storage | undefined;
    try { storage = localStorage; } catch {}
    const sent = await resumableUpload({ endpoint: storageUrl.href, objectName: path, file: prepared, contentType, token: session.access_token, apiKey: SUPABASE_ANON, storage });
    if (!sent) {
      const { error } = await sb.storage.from("media").upload(path, prepared, { contentType, upsert: true });
      if (error) throw error;
    }
    return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  })();
  activeUploads.set(path, send);
  try { return await send; } finally { activeUploads.delete(path); }
}
