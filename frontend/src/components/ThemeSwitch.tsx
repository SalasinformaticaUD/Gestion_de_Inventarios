"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

export function ThemeSwitch() {
  const [dark, setDark] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const pathname = usePathname();
  useEffect(() => { const saved = window.localStorage.getItem("sgoas-theme") === "dark"; setDark(saved); document.documentElement.dataset.theme = saved ? "dark" : "light"; }, []);
  useEffect(() => { setHost(document.querySelector<HTMLElement>(".topbar")); }, [pathname]);
  const toggle = () => { const next = !dark; setDark(next); document.documentElement.dataset.theme = next ? "dark" : "light"; window.localStorage.setItem("sgoas-theme", next ? "dark" : "light"); window.dispatchEvent(new Event("sgoas-theme-updated")); };
  if (!host) return null;
  return createPortal(<button type="button" className="theme-switch" onClick={toggle} aria-label={dark ? "Activar modo claro" : "Activar modo oscuro"} aria-pressed={dark} title={dark ? "Modo claro" : "Modo oscuro"}>{dark ? "☀" : "☾"}</button>, host);
}
