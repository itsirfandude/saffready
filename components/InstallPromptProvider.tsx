"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { getInstallPlatform, InstallPromptController, type InstallPlatform, type InstallState } from "@/src/lib/install-prompt";

type InstallPromptContextValue = { state: InstallState; platform: InstallPlatform; install: () => Promise<void> };
export const InstallPromptContext = createContext<InstallPromptContextValue>({ state: "unavailable", platform: "other", install: async () => {} });

export function InstallPromptProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<InstallState>("unavailable");
  const [platform, setPlatform] = useState<InstallPlatform>("other");
  const controller = useRef<InstallPromptController | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const isIPad = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    const detectedPlatform = getInstallPlatform(navigator.userAgent, standalone, isIPad);
    setPlatform(detectedPlatform);
    if (detectedPlatform === "android-chrome" || detectedPlatform === "android-other") {
      const braveNavigator = navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } };
      void braveNavigator.brave?.isBrave?.().then(isBrave => { if (isBrave) setPlatform("android-brave"); }).catch(() => {});
    }

    const storage = {
      getItem: (key: string) => { try { return window.localStorage.getItem(key); } catch { return null; } },
      setItem: (key: string, value: string) => { try { window.localStorage.setItem(key, value); } catch { /* Optional persistence. */ } },
      removeItem: (key: string) => { try { window.localStorage.removeItem(key); } catch { /* Optional persistence. */ } },
    };
    const instance = new InstallPromptController(window, storage, setState, standalone);
    controller.current = instance;
    const unmount = instance.mount();
    return () => { unmount(); controller.current = null; };
  }, []);

  const value = { state, platform, install: async () => { await controller.current?.install(); } };
  return <InstallPromptContext.Provider value={value}>{children}</InstallPromptContext.Provider>;
}

export function useInstallPrompt() { return useContext(InstallPromptContext); }
