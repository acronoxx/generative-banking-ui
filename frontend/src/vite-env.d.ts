// Environment variables read by the page (.env file, VITE_ prefix)
interface ImportMetaEnv {
  readonly VITE_RUNTIME_URL: string;
  // Backend (FastAPI), called directly by the page: transfer confirmation (src/api/)
  readonly VITE_BACKEND_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
