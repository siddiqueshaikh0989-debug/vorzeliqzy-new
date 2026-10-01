import { useEffect, useRef, useState } from "react";

/**
 * SSR-safe localStorage-backed state. The initial render always uses `initial`
 * so hydration matches; stored values load in an effect on the client.
 */
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  /** Last value known to be in storage (or `initial` when nothing stored). */
  const writtenRef = useRef<T>(initial);
  /** True once the load effect has finished (state now reflects storage). */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as T;
        writtenRef.current = parsed;
        setValue(parsed);
      }
    } catch {
      /* ignore unreadable storage */
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    // Never write before hydration completes: this effect's first run carries
    // `initial`, and writing it would clobber the stored value before the
    // load effect's setValue commits — racing with sibling instances mounted
    // on the same key (the workspace mounts panels twice) and erasing it.
    if (!ready) return;
    // Skip redundant writes (mount pass after hydration, undo back to the
    // last value known to be in storage).
    if (value === writtenRef.current) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      writtenRef.current = value;
    } catch {
      /* ignore quota errors */
    }
  }, [key, value, ready]);

  return [value, setValue] as const;
}
