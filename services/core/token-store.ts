/**
 * Where the signed-in admin's tokens live. "Remember me" keeps them in localStorage (survives a
 * browser restart); otherwise sessionStorage (gone when the tab closes). Components subscribe
 * through `useSession` so signing in or out anywhere updates every screen.
 */
export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export type Persistence = "local" | "session";

const KEY = "dang.admin.session";

type Listener = () => void;
const listeners = new Set<Listener>();

let cache: SessionTokens | null | undefined;

const isBrowser = (): boolean => typeof window !== "undefined";

function storageFor(persistence: Persistence): Storage {
  return persistence === "local" ? window.localStorage : window.sessionStorage;
}

function read(): SessionTokens | null {
  if (!isBrowser()) return null;
  for (const persistence of ["session", "local"] as const) {
    const raw = storageFor(persistence).getItem(KEY);
    if (!raw) continue;
    try {
      const value = JSON.parse(raw) as Partial<SessionTokens>;
      if (typeof value.accessToken === "string" && typeof value.refreshToken === "string")
        return { accessToken: value.accessToken, refreshToken: value.refreshToken };
    } catch {
      storageFor(persistence).removeItem(KEY);
    }
  }
  return null;
}

/** Which storage holds the current session, so a refresh writes back to the same place. */
function currentPersistence(): Persistence {
  return isBrowser() && window.localStorage.getItem(KEY) ? "local" : "session";
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

if (isBrowser()) {
  // Signing out (or in) in another tab updates this one.
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY && event.key !== null) return;
    cache = undefined;
    emit();
  });
}

export const tokenStore = {
  get(): SessionTokens | null {
    if (cache === undefined) cache = read();
    return cache;
  },

  hasSession(): boolean {
    return tokenStore.get() !== null;
  },

  /** Starts a session after sign-in. */
  set(tokens: SessionTokens, persistence: Persistence): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(KEY);
    storageFor(persistence).setItem(KEY, JSON.stringify(tokens));
    cache = tokens;
    emit();
  },

  /** Swaps in refreshed tokens, keeping the storage the session started in. */
  update(tokens: SessionTokens): void {
    if (!isBrowser()) return;
    storageFor(currentPersistence()).setItem(KEY, JSON.stringify(tokens));
    cache = tokens;
    emit();
  },

  clear(): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(KEY);
    cache = null;
    emit();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
