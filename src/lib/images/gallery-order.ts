export function placeCoverFirst(images: string[], image: string) {
  const index = images.indexOf(image);
  if (index <= 0) return images;
  return [image, ...images.slice(0, index), ...images.slice(index + 1)];
}
