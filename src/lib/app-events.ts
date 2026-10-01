export type AppEvent = "export:open" | "editor:save" | "library:search";

const listeners = new Map<AppEvent, Set<() => void>>();

export function onAppEvent(event: AppEvent, handler: () => void) {
  const set = listeners.get(event) ?? new Set<() => void>();
  set.add(handler);
  listeners.set(event, set);
  return () => {
    set.delete(handler);
  };
}

export function emitAppEvent(event: AppEvent) {
  listeners.get(event)?.forEach((handler) => handler());
}
