"use client";

import { closeCosmosSession, useCosmosSession } from "@/features/auth/lib/cosmosSession";
import { useRouter } from "next/navigation";

export function CosmosSignOut() {
  const session = useCosmosSession();
  const router = useRouter();
  if (!session) return null;
  return <button type="button" className="cosmos-sign-out" onClick={() => { closeCosmosSession(); router.push("/"); }}>↪ Salir</button>;
}
