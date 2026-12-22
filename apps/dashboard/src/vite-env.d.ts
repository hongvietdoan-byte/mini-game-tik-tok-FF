/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CINEMA_TIKTOK_SOURCE_CONTROL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
