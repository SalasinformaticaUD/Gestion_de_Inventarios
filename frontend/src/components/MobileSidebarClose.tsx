"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

export function MobileSidebarClose() {
  const pathname = usePathname();
  const isInventory = pathname.startsWith("/inventarios");
  const [isMobilePanelOpen, setIsMobilePanelOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setIsMobilePanelOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(".menu")) {
        if (window.matchMedia("(max-width: 900px)").matches) {
          setIsMobilePanelOpen((open) => !open);
          return;
        }
        document.body.classList.toggle("inventory-nav-collapsed");
        return;
      }
      if (
        window.matchMedia("(max-width: 900px)").matches &&
        target?.closest(".persistent-inventory-nav a, .sidebar nav a, .application-selector a, .cosmos-sign-out")
      ) {
        setIsMobilePanelOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && window.matchMedia("(max-width: 900px)").matches) {
        setIsMobilePanelOpen(false);
      }
    };

    document.addEventListener("click", onDocumentClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("mobile-nav-open", isMobilePanelOpen);
    document.body.classList.toggle("mobile-nav-closed", !isMobilePanelOpen);
    return () => {
      document.body.classList.remove("mobile-nav-open", "mobile-nav-closed");
    };
  }, [isMobilePanelOpen]);

  useEffect(() => {
    setHost(document.querySelector<HTMLElement>(".persistent-inventory-nav"));
  }, [pathname]);

  if (!isInventory) return null;

  return (
    <>
      {isMobilePanelOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          onClick={() => setIsMobilePanelOpen(false)}
          aria-label="Cerrar menú lateral"
        />
      )}
      {host &&
        createPortal(
          <button
            type="button"
            className="mobile-sidebar-close"
            onClick={() => setIsMobilePanelOpen(false)}
            aria-label="Cerrar panel lateral"
          >
            ×
          </button>,
          host
        )}
    </>
  );
}
