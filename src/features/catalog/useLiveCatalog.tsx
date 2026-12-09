import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { parseCatalogPayload, type CatalogPayload } from "../../lib/open-course";

const CACHE_KEY = "openstart_catalog_v1";

export type CatalogStatus = "loading" | "live" | "snapshot" | "stale" | "error";

interface CatalogContextValue {
  payload: CatalogPayload | null;
  status: CatalogStatus;
  refreshing: boolean;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

function readCache(): CatalogPayload | null {
  if (typeof window === "undefined") return null;
  try {
    return parseCatalogPayload(JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "null"));
  } catch {
    return null;
  }
}

function writeCache(payload: CatalogPayload): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // A full or unavailable local store should not break course discovery.
  }
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [payload, setPayload] = useState<CatalogPayload | null>(() => readCache());
  const [status, setStatus] = useState<CatalogStatus>(() => readCache() ? "stale" : "loading");
  const [refreshing, setRefreshing] = useState(false);
  const started = useRef(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setStatus((current) => current === "stale" ? "stale" : "loading");
    try {
      const response = await fetch(`/api/catalog${refresh ? "?refresh=1" : ""}`, {
        cache: refresh ? "no-store" : "default",
        headers: { accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Catalogue request failed (${response.status})`);
      const next = parseCatalogPayload(await response.json());
      if (!next) throw new Error("The catalogue returned an unreadable response");
      setPayload(next);
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setStatus(offline ? "stale" : next.live ? "live" : "snapshot");
      writeCache(next);
    } catch {
      const cached = readCache();
      if (cached) setPayload(cached);
      setStatus(cached ? "stale" : "error");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load(false);
  }, [load]);

  const value = useMemo<CatalogContextValue>(() => ({
    payload,
    status,
    refreshing,
    refresh: () => load(true),
    retry: () => load(false),
  }), [load, payload, refreshing, status]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useLiveCatalog(): CatalogContextValue {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("useLiveCatalog must be used inside CatalogProvider");
  return context;
}