"use client";

import { createContext, useContext, useState } from "react";
import { Gallery } from "@/components/store/gallery";

const VariantImage = createContext<{ image: string | null; select: (image: string | null) => void }>({ image: null, select: () => {} });

export const useVariantImage = () => useContext(VariantImage);

export function VariantSelection({ children }: { children: React.ReactNode }) {
  const [image, select] = useState<string | null>(null);
  return <VariantImage.Provider value={{ image, select }}>{children}</VariantImage.Provider>;
}

export function VariantGallery({ images, name }: { images: string[]; name: string }) {
  const { image } = useVariantImage();
  return <Gallery key={image ?? name} images={image ? [image, ...images.filter(src => src !== image)] : images} name={name} />;
}
