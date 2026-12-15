import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

export function useAsyncData<T>(loader: () => Promise<T>) {
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  const [data, setData] = useState<T | null>(null);
  const dataRef = useRef<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      dataRef.current = result;
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (!options?.silent) setLoading(false);
    }
  }, []);

  // �1��,S�1%�,?�,�,s realtime/polling: �,-�,�,>�1?�,"�,�,,�1%�,-�,��,1�,��1?�,s�,��1%�,-�,؅,��,��,�,؅1,�,"�,��1,�,��1^�1��,��1%�,^�,-�,?�,��,��,z�,��,'�,s
  const refresh = useCallback(() => {
    void reload({ silent: true });
  }, [reload]);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: dataRef.current !== null });
    }, [reload]),
  );

  return { data, loading, error, reload, refresh };
}
