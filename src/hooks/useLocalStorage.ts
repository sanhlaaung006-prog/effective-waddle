import { useEffect, useState } from "react";

/** useState persisted to localStorage — the app's on-device database (MVP). */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full (large imported papers) or unavailable — fail quietly.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
