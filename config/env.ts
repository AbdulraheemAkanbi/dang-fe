/**
 * Runtime configuration read from `NEXT_PUBLIC_*` variables (inlined at build time, so restart
 * the dev server after changing `.env.local`).
 */
export const env = {
  /** DANG API base URL. Defaults to the hosted API so a fresh checkout talks to it. */
  apiUrl: process.env.NEXT_PUBLIC_API_URL || "https://dang-g9kj.onrender.com",
  /**
   * Feature modules that have not been moved to `services/` yet keep their in-memory mock data
   * until this is `false`. Modules in `services/` always call the API.
   */
  useMocks: process.env.NEXT_PUBLIC_USE_MOCKS !== "false",
} as const;
