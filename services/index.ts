/**
 * API layer. One service per backend module; each validates its responses with the zod
 * contracts in `contracts/`. Screens reach these through React Query hooks, never directly.
 */
export { adminAuthService } from "./admin-auth.service";
export { authService } from "./auth.service";
export { ApiError, errorMessage, isApiError } from "./core/api-error";
export { tokenStore, type Persistence, type SessionTokens } from "./core/token-store";
export * from "./contracts/auth.contract";
export { settingsService } from "./settings.service";
export * from "./contracts/settings.contract";
export type { DownloadedFile } from "./core/http-client";
