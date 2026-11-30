// Environment variables read by the page (.env file, VITE_ prefix)
interface ImportMetaEnv {
  readonly VITE_RUNTIME_URL: string;
  // TEMPORARY (dev token): fake session token until the login exists
  readonly VITE_DEV_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
