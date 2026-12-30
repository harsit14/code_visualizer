/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "false" ships a service worker that removes itself instead of caching the app. */
  readonly VITE_SERVICE_WORKER?: string;
}
