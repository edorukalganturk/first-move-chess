import { isAndroidApp } from './native-platform';

// Android OS and System WebView update independently. Keep older supported WebViews
// from failing at startup before the player can open a lesson or update WebView.
if (isAndroidApp) {
  if (!String.prototype.replaceAll) Object.defineProperty(String.prototype, 'replaceAll', {
    value: function(this: string, search: string | RegExp, replacement: string) {
      if (search instanceof RegExp) {
        if (!search.global) throw new TypeError('replaceAll requires a global RegExp');
        return String(this).replace(search, replacement);
      }
      return String(this).split(String(search)).join(replacement);
    }, writable: true, configurable: true,
  });
  if (!Object.hasOwn) Object.defineProperty(Object, 'hasOwn', {
    value: (object: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(object, key),
    writable: true, configurable: true,
  });
  if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', {
    value: function (this: unknown[], index: number) {
      const offset = Math.trunc(Number(index) || 0);
      return this[offset < 0 ? this.length + offset : offset];
    }, writable: true, configurable: true,
  });
  if (!crypto.randomUUID) Object.defineProperty(crypto, 'randomUUID', {
    value: () => {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }, configurable: true,
  });
}
