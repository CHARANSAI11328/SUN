"use client";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToSunLetterPush(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return {
      ok: false,
      message: "Push notifications are not supported on this browser.",
    };
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return {
      ok: false,
      message: "Push notifications are not configured yet.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      message: "Notification permission was not granted.",
    };
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  const res = await fetch("/api/notifications/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
    }),
  });

  if (!res.ok) {
    return {
      ok: false,
      message: "Could not save push subscription to your account.",
    };
  }

  return { ok: true, message: "Push notifications enabled on this device!" };
}

export async function sendTestSunLetterPush(): Promise<{
  ok: boolean;
  message: string;
}> {
  const res = await fetch("/api/notifications/test", { method: "POST" });
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    message?: string;
  } | null;

  if (!res.ok || !body?.ok) {
    return {
      ok: false,
      message: body?.message || "Could not send test notification.",
    };
  }

  return { ok: true, message: "Test notification sent!" };
}
