import { useEffect, useSyncExternalStore } from "react";

const STORAGE_KEY = "pop-school-effects";
const subscribers = new Set<() => void>();
let currentSetting: boolean | undefined;
let storageListenerAttached = false;

function readSetting() {
  if (currentSetting !== undefined) return currentSetting;
  try {
    currentSetting = typeof window === "undefined" || window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    currentSetting = true;
  }
  return currentSetting;
}

function syncDocumentClass(enabled: boolean) {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("effects-off", !enabled);
  }
}

function notifySubscribers() {
  subscribers.forEach(listener => listener());
}

function setSetting(enabled: boolean, persist = true) {
  currentSetting = enabled;
  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      // Keep the in-memory setting even when storage is unavailable.
    }
  }
  syncDocumentClass(enabled);
  notifySubscribers();
}

function handleStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  currentSetting = event.key === null || event.newValue !== "off";
  syncDocumentClass(currentSetting);
  notifySubscribers();
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  if (!storageListenerAttached && typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
    storageListenerAttached = true;
  }
  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0 && storageListenerAttached && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
      storageListenerAttached = false;
    }
  };
}

function getSnapshot() {
  return readSetting();
}

function getServerSnapshot() {
  return true;
}

export function useEffects() {
  const enabled = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => syncDocumentClass(enabled), [enabled]);
  return { effectsEnabled: enabled, toggleEffects: () => setSetting(!enabled) };
}
