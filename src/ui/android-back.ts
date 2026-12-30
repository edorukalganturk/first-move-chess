import { useEffect, useRef } from 'react';
import { isAndroidApp } from './native-platform';

/**
 * Android hardware back button.
 *
 * MainActivity calls window.chessMahalBack() on every back press and only closes the app
 * when it returns false. App.tsx installs the handler and decides the order; screens that own
 * their own back step (a raised lesson panel, the variation ring) register a named layer.
 */
type BackHandler = () => boolean;
export type BackLayer = 'lesson' | 'hall';

declare global {
  interface Window {
    chessMahalBack?: BackHandler;
  }
}

const layers = new Map<BackLayer, BackHandler>();

export function runBackLayer(name: BackLayer) {
  return layers.get(name)?.() ?? false;
}

/** Registers `handler` for `name` while `active` is true (Android build only). */
export function useBackLayer(name: BackLayer, active: boolean, handler: BackHandler) {
  const current = useRef(handler);
  current.current = handler;
  useEffect(() => {
    if (!isAndroidApp || !active) return;
    const entry: BackHandler = () => current.current();
    layers.set(name, entry);
    return () => {
      if (layers.get(name) === entry) layers.delete(name);
    };
  }, [name, active]);
}

/** Closes an open popover or modal dialog through its existing Escape handling. */
export function closeOpenOverlay() {
  const open = document.querySelector('[aria-modal="true"], .move-notes__popup:not([hidden])');
  if (!open) return false;
  // A required choice (for example an expedition gift) ignores Escape; back then simply does nothing.
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return true;
}

export function installBackHandler(handler: BackHandler) {
  if (!isAndroidApp) return () => {};
  window.chessMahalBack = handler;
  return () => {
    if (window.chessMahalBack === handler) delete window.chessMahalBack;
  };
}
