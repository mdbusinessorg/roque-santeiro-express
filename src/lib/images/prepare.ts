function matches(header: Uint8Array, bytes: number[], offset = 0) {
  return bytes.every((byte, i) => header[offset + i] === byte);
}

export async function prepareImage(file: File, maxSide = 1600, preserveTransparency = false): Promise<File> {
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error("Seleccione uma imagem até 8 MB.");
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = matches(header, [255, 216, 255]);
  const png = matches(header, [137, 80, 78, 71, 13, 10, 26, 10]);
  const webp = matches(header, [82, 73, 70, 70]) && matches(header, [87, 69, 66, 80], 8);
  if (!jpeg && !png && !webp) throw new Error("Use uma imagem JPEG, PNG ou WebP.");

  const mime = jpeg ? "image/jpeg" : png ? "image/png" : "image/webp";
  const url = URL.createObjectURL(new Blob([file], { type: mime }));
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error("Não foi possível ler a imagem."); }
    const largest = Math.max(image.naturalWidth, image.naturalHeight);
    if (largest > 8000 || largest < 1) throw new Error("A imagem deve ter até 8 000 píxeis de largura ou altura.");
    const scale = Math.min(1, maxSide / largest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível preparar a imagem.");
    const format = preserveTransparency && !jpeg ? "image/png" : "image/jpeg";
    if (format === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, 0.86));
    if (!blob) throw new Error("Não foi possível guardar a imagem.");
    return new File([blob], format === "image/png" ? "imagem.png" : "imagem.jpg", { type: format });
  } finally {
    URL.revokeObjectURL(url);
  }
}
