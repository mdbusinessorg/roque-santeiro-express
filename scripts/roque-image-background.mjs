export function removeWhiteBackground(pixels, width, height) {
  const count = width * height;
  const mask = new Uint8Array(count);
  const queue = new Int32Array(count);
  let end = 0;
  let edge = 0;
  let whiteEdge = 0;
  function visit(p, boundary = false) {
    const i = 3 * p;
    const lo = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    const hi = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (boundary) {
      edge++;
      if (lo >= 238 && hi - lo <= 13) whiteEdge++;
    }
    if (!mask[p] && lo >= 225 && hi - lo <= 18) {
      mask[p] = 1;
      queue[end++] = p;
    }
  }
  for (let x = 0; x < width; x++) {
    visit(x, true);
    visit((height - 1) * width + x, true);
  }
  for (let y = 1; y < height - 1; y++) {
    visit(y * width, true);
    visit(y * width + width - 1, true);
  }
  if (whiteEdge < 0.97 * edge) return null;
  for (let start = 0; start < end; start++) {
    const p = queue[start];
    if (p % width) visit(p - 1);
    if (p % width < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < count - width) visit(p + width);
  }
  if (end < count * 0.14 || end > count * 0.9) return null;
  const result = Buffer.alloc(count * 4);
  for (let p = 0; p < count; p++) {
    pixels.copy(result, p * 4, p * 3, p * 3 + 3);
    result[p * 4 + 3] = mask[p] ? 0 : 255;
  }
  return result;
}
