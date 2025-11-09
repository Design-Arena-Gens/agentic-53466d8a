import { useEffect, useState } from "react";
import { loadFromStorage, saveToStorage } from "../lib/storage";

export function usePersistentState<T>(key: string, initialValue: T) {
  const [state, setState] = useState<T>(() => loadFromStorage(key, initialValue));

  useEffect(() => {
    setState(loadFromStorage(key, initialValue));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    saveToStorage(key, state);
  }, [key, state]);

  return [state, setState] as const;
}
