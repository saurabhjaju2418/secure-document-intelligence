import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

/** Native-shell setup. No-ops on the web/PWA build. No network use. */
export async function initNative(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0b0f14' });
  } catch { /* status bar is cosmetic */ }
  // Android hardware back: close dialogs/history first, else exit app.
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.exitApp();
  });
  try { await SplashScreen.hide(); } catch { /* already hidden */ }
}

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/** Design platform: Apple HIG on iOS, Material 3 on Android, premium web. */
export const designPlatform = (): 'ios' | 'android' | 'web' => {
  const native = Capacitor.getPlatform();
  if (native === 'ios' || native === 'android') return native;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'web';
};

/** Download/export the ORIGINAL file. Native: write to cache + share sheet
 *  (user chooses Files/Drive/etc). Web: anchor download. No network. */
export async function downloadOriginal(rawName: string, mime: string, bytes: Uint8Array): Promise<void> {
  // Imported records can carry any sourceName: strip path separators so
  // a crafted name can never write outside the native cache folder.
  const sourceName = rawName.split(/[\\/]/).pop()?.trim() || 'vaultfind-document';
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    let b64 = '';
    for (let i = 0; i < bytes.length; i += 32768)
      b64 += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const written = await Filesystem.writeFile({
      path: sourceName, data: btoa(b64), directory: Directory.Cache });
    await Share.share({ title: sourceName, url: written.uri });
    return;
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = sourceName; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
