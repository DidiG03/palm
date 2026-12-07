import type { PerformResult } from "./lib/perform-result";

export type PalmApp = {
  platform: () => Promise<{ mac: boolean }>;
  perform: (action: string, media: string) => Promise<PerformResult>;
};

declare global {
  interface Window {
    palm?: PalmApp;
  }
}

export {};
