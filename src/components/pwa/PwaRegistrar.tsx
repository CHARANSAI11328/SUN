"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "sunletter-pwa-banner-dismissed";

function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

function subscribeClient(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getIOSSnapshot(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return false;
  }
  const win = window as Window & { MSStream?: unknown };
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !win.MSStream;
}

function getDismissedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function PwaRegistrar() {
  const pathname = usePathname();
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false,
  );
  const isIOS = useSyncExternalStore(
    subscribeClient,
    getIOSSnapshot,
    () => false,
  );
  const storedDismissed = useSyncExternalStore(
    subscribeClient,
    getDismissedSnapshot,
    () => true,
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedOverride, setInstalledOverride] = useState(false);
  const [dismissedOverride, setDismissedOverride] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const isInstalled = isStandalone || installedOverride;
  const canInstall = deferredPrompt !== null && !isInstalled;
  const dismissed = storedDismissed || dismissedOverride;

  const stateRef = useRef({ canInstall, isInstalled, isIOS });
  useEffect(() => {
    stateRef.current = { canInstall, isInstalled, isIOS };
    window.dispatchEvent(
      new CustomEvent("sunletter:pwa-state", {
        detail: { canInstall, isInstalled, isIOS },
      }),
    );
  }, [canInstall, isInstalled, isIOS]);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      setDeferredPrompt(null);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          setInstalledOverride(true);
          setGuideOpen(false);
        }
      } catch {
        setGuideOpen(true);
      }
      return;
    }
    if (!stateRef.current.isInstalled) {
      setGuideOpen(true);
    }
  }, [deferredPrompt]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      window.isSecureContext
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Ignore registration failures in restricted browser environments
        });
    }
  }, []);

  useEffect(() => {
    function handleBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    function handleAppInstalled() {
      setDeferredPrompt(null);
      setInstalledOverride(true);
      setGuideOpen(false);
    }

    function handlePwaQuery() {
      window.dispatchEvent(
        new CustomEvent("sunletter:pwa-state", {
          detail: stateRef.current,
        }),
      );
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("sunletter:pwa-query", handlePwaQuery);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("sunletter:pwa-query", handlePwaQuery);
    };
  }, []);

  useEffect(() => {
    function handleInstallPromptRequest() {
      void triggerInstall();
    }
    window.addEventListener("sunletter:install-prompt", handleInstallPromptRequest);
    return () => {
      window.removeEventListener(
        "sunletter:install-prompt",
        handleInstallPromptRequest,
      );
    };
  }, [triggerInstall]);

  useEffect(() => {
    if (!guideOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setGuideOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen]);

  function handleDismiss() {
    setDismissedOverride(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage failures
    }
  }

  const showBanner =
    pathname !== "/offline" &&
    !isInstalled &&
    !dismissed &&
    !guideOpen &&
    (canInstall || isIOS);

  return (
    <>
      {showBanner && (
        <aside
          aria-label="Install SunLetter app"
          className="fixed left-3 right-3 bottom-[calc(92px+env(safe-area-inset-bottom))] min-[850px]:left-auto min-[850px]:right-6 min-[850px]:bottom-6 min-[850px]:w-[360px] z-[35] rounded-[22px] border p-3.5 shadow-lg"
          style={{
            background: "var(--surface-strong, rgba(255, 255, 255, 0.96))",
            borderColor: "var(--border, #d8cce0)",
            boxShadow: "0 14px 36px rgba(57, 45, 77, 0.16)",
            backdropFilter: "blur(10px)",
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{
                background: "var(--lavender-soft, #f2eaf8)",
                color: "var(--plum, #694790)",
              }}
              aria-hidden="true"
            >
              <Smartphone size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="m-0 text-[15px] font-bold leading-snug"
                style={{ color: "var(--ink, #392d4d)" }}
              >
                Install SunLetter
              </p>
              <p
                className="m-0 mt-0.5 text-[13px] leading-snug"
                style={{ color: "var(--muted, #756b80)" }}
              >
                {canInstall
                  ? "Add SunLetter to your home screen for quick, app-like access."
                  : "On iPhone or iPad, tap Share and choose Add to Home Screen."}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="min-h-[44px] rounded-xl px-3.5 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer border-0"
                  style={{ background: "var(--plum, #694790)" }}
                >
                  {canInstall ? (
                    <>
                      <Download size={15} aria-hidden="true" />
                      Install App
                    </>
                  ) : (
                    <>
                      <Share size={15} aria-hidden="true" />
                      How to Install
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="min-h-[44px] rounded-xl px-3 py-2 text-[13px] font-semibold bg-transparent border cursor-pointer"
                  style={{
                    borderColor: "var(--border, #d8cce0)",
                    color: "var(--muted, #756b80)",
                  }}
                >
                  Not now
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="min-h-[44px] min-w-[44px] -mr-1.5 -mt-1.5 inline-flex items-center justify-center rounded-xl bg-transparent border-0 cursor-pointer"
              style={{ color: "var(--muted, #756b80)" }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}

      {guideOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ background: "rgba(48, 40, 57, 0.45)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="w-full max-w-md rounded-[26px] border p-6 shadow-xl"
            style={{
              background: "var(--cream, #fff9ef)",
              borderColor: "var(--border, #d8cce0)",
              color: "var(--ink, #392d4d)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pwa-install-guide-title"
                  className="m-0 text-xl font-semibold"
                  style={{ fontFamily: "var(--display, Georgia, serif)" }}
                >
                  Install SunLetter on this device
                </h2>
                <p
                  className="m-0 mt-1 text-sm"
                  style={{ color: "var(--muted, #756b80)" }}
                >
                  Follow these quick steps for your browser:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-xl bg-transparent border-0 cursor-pointer"
                style={{ color: "var(--muted, #756b80)" }}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed">
              {isIOS ? (
                <ol className="m-0 pl-5 space-y-2">
                  <li>
                    Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong>Add</strong> in the top-right corner to launch
                    SunLetter like an app.
                  </li>
                </ol>
              ) : (
                <ol className="m-0 pl-5 space-y-2">
                  <li>
                    Open your browser&apos;s menu (the three dots or install icon in
                    the address bar).
                  </li>
                  <li>
                    Select <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong>.
                  </li>
                  <li>
                    Confirm to pin SunLetter to your home screen or desktop.
                  </li>
                </ol>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer"
                style={{ background: "var(--plum, #694790)" }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
