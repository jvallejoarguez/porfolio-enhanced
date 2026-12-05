/// <reference types="vite/client" />

declare const __UPDATED__: string;

interface ImportMetaEnv {
  readonly VITE_PRESENCE_URL?: string;
}

interface Window {
  __app?: boolean;
}
