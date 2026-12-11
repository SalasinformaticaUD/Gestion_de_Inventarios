"use client";

import { useCallback, useEffect, useState } from "react";

export type AsyncResource<T> = {
  data: T | undefined;
  loading: boolean;
  error: Error | undefined;
  reload: () => Promise<void>;
};

/** Carga recursos del dominio con estados consistentes de carga y error. */
export function useAsyncResource<T>(loader: () => Promise<T>): AsyncResource<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error>();
  const reload = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try { setData(await loader()); }
    catch (reason) { setError(reason instanceof Error ? reason : new Error("No fue posible cargar la información.")); }
    finally { setLoading(false); }
  }, [loader]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, loading, error, reload };
}
