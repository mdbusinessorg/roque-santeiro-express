"use client";

import { AdminShell } from "@/components/admin/admin-shell";
import { RoqueStoreProvider } from "@/components/seller/use-my-store";

export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell roqueOnly><RoqueStoreProvider>{children}</RoqueStoreProvider></AdminShell>;
}
