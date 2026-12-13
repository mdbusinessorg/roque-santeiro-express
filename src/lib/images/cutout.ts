/** Recorta o fundo branco ligado às margens. Devolve o ficheiro original quando a foto não tem fundo branco uniforme. */
export async function cutoutWhiteBackground(file: File, maxSide = 1200): Promise<File> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, width, height);
  const px = image.data;
  const count = width * height;
  const mask = new Uint8Array(count);
  const queue = new Int32Array(count);
  let end = 0, edge = 0, whiteEdge = 0;
  const visit = (p: number, boundary = false) => {
    const i = 4 * p;
    if (px[i + 3] < 250) { if (boundary) edge = Infinity; return; }
    const lo = Math.min(px[i], px[i + 1], px[i + 2]);
    const hi = Math.max(px[i], px[i + 1], px[i + 2]);
    if (boundary) { edge++; if (lo >= 238 && hi - lo <= 13) whiteEdge++; }
    if (!mask[p] && lo >= 225 && hi - lo <= 18) { mask[p] = 1; queue[end++] = p; }
  };
  for (let x = 0; x < width; x++) { visit(x, true); visit((height - 1) * width + x, true); }
  for (let y = 1; y < height - 1; y++) { visit(y * width, true); visit(y * width + width - 1, true); }
  if (whiteEdge < 0.97 * edge) return file;
  for (let start = 0; start < end; start++) {
    const p = queue[start];
    if (p % width) visit(p - 1);
    if (p % width < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < count - width) visit(p + width);
  }
  if (end < count * 0.14 || end > count * 0.9) return file;
  for (let p = 0; p < count; p++) if (mask[p]) px[4 * p + 3] = 0;
  ctx.putImageData(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob ? new File([blob], "recorte.png", { type: "image/png" }) : file;
}

/** Fotos recortadas (PNG/WebP transparentes) assentam numa base em vez de um fundo liso. */
export function isCutout(url?: string | null) {
  return !!url && (/\/catalog-cutouts\//.test(url) || /\.png(\?|$)/i.test(url));
}
