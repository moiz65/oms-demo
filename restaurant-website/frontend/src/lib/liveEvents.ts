const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

let source: EventSource | undefined;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Call fn when the server says the catalog (menu, offers, deals) changed. Returns unsubscribe. */
export function onCatalogChange(fn: () => void): () => void {
  if (typeof EventSource === "undefined") return () => {};
  if (!source) {
    source = new EventSource(`${API_BASE}/events`);
    source.addEventListener("catalog", () => {
      // coalesce bursts of edits into one refetch
      clearTimeout(timer);
      timer = setTimeout(() => listeners.forEach((f) => f()), 300);
    });
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
