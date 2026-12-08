const chunkSize = 6 * 1024 * 1024;
const version = "1.0.0";

function offset(response, length) {
  const value = response.headers.get("Upload-Offset");
  const parsed = value === null ? NaN : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > length) {
    throw new Error("O servidor não devolveu uma posição de envio válida.");
  }
  return parsed;
}

export async function resumableUpload({ endpoint, objectName, file, contentType, token, apiKey, storage, request = fetch }) {
  const entry = `rse.upload.v1.${objectName}`;
  const headers = { "Tus-Resumable": version, Authorization: `Bearer ${token}`, apikey: apiKey, "x-upsert": "true" };
  const start = new URL(endpoint);
  function safeLocation(value) {
    if (!value) return null;
    try {
      const url = new URL(value, start);
      return url.origin === start.origin && url.pathname.startsWith(`${start.pathname}/`) ? url.href : null;
    } catch { return null; }
  }
  function remember(value) {
    try {
      if (value) storage?.setItem(entry, value);
      else storage?.removeItem(entry);
    } catch {}
  }
  let session = null;
  try { session = safeLocation(storage?.getItem(entry)); } catch {}
  let position = 0;
  if (session) {
    const response = await request(session, { method: "HEAD", cache: "no-store", headers });
    if (response.status === 404 || response.status === 410) {
      session = null;
      remember(null);
    } else if (response.ok) position = offset(response, file.size);
    else throw new Error(`Não foi possível retomar o envio (HTTP ${response.status}).`);
  }
  if (!session) {
    const metadata = { bucketName: "media", objectName, contentType, cacheControl: "3600" };
    const response = await request(start.href, { method: "POST", headers: {
      ...headers,
      "Upload-Length": String(file.size),
      "Upload-Metadata": Object.entries(metadata).map(([key, value]) => `${key} ${btoa(value)}`).join(","),
    } });
    if ([404, 405, 501].includes(response.status)) return false;
    if (!response.ok) throw new Error(`Não foi possível iniciar o envio (HTTP ${response.status}).`);
    session = safeLocation(response.headers.get("Location"));
    if (!session) throw new Error("O servidor não devolveu uma ligação de envio válida.");
    remember(session);
  }
  while (position < file.size) {
    const next = Math.min(position + chunkSize, file.size);
    const response = await request(session, {
      method: "PATCH", headers: { ...headers, "Content-Type": "application/offset+octet-stream", "Upload-Offset": String(position) },
      body: file.slice(position, next),
    });
    if (!response.ok) throw new Error(`Envio interrompido (HTTP ${response.status}). Tente retomar.`);
    position = offset(response, file.size);
    if (position !== next) throw new Error("O servidor não confirmou o bloco enviado.");
  }
  remember(null);
  return true;
}
