"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { closeCosmosSession, readCosmosSession, sessionEvent } from "@/features/auth/lib/cosmosSession";

const themeKey = "sgoas-theme";

export function CosmosSessionBridge() {
  const router = useRouter();
  useEffect(() => {
    const applyTheme = () => { document.documentElement.dataset.theme = window.localStorage.getItem(themeKey) === "dark" ? "dark" : "light"; };
    const syncSession = () => {
      const session = readCosmosSession();
      document.documentElement.dataset.cosmosSession = session ? "active" : "development";
      document.documentElement.dataset.cosmosUser = session?.usuario?.nombreUsuario ?? "";
    };
    applyTheme(); syncSession();
    const closeFromCommonSidebar = (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest<HTMLButtonElement>(".sidebar footer button");
      if (!button?.textContent?.includes("Salir")) return;
      closeCosmosSession(); router.push("/");
    };
    window.addEventListener(sessionEvent, syncSession);
    window.addEventListener("storage", syncSession);
    document.addEventListener("click", closeFromCommonSidebar);
    return () => { window.removeEventListener(sessionEvent, syncSession); window.removeEventListener("storage", syncSession); document.removeEventListener("click", closeFromCommonSidebar); };
  }, [router]);
  return null;
}
