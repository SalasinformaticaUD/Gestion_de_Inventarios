import type { Metadata } from "next";
import "./globals.css";
import { PersistentInventoryNav } from "@/components/PersistentInventoryNav";
import { CosmosSessionBridge } from "@/components/layout/CosmosSessionBridge";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { MobileSidebarClose } from "@/components/MobileSidebarClose";
import { InventoryApplicationSelector } from "@/components/InventoryApplicationSelector";
import { CosmosSignOut } from "@/components/CosmosSignOut";

export const metadata: Metadata = { title: "COSMOS · Gestión de Inventarios", description: "Gestión operativa de inventarios" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body><CosmosSessionBridge />{children}<PersistentInventoryNav /><InventoryApplicationSelector /><CosmosSignOut /><ThemeSwitch /><MobileSidebarClose /></body></html>;
}
