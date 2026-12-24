import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './liquid-glass.css'; // liquid-glass screen layer over index.css tokens
import { designPlatform, initNative, isNativeApp } from './native';
import { applyTheme, initialTheme } from './theme';
document.documentElement.dataset.platform = designPlatform();
applyTheme(initialTheme()); // saved theme before first paint, no flash
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
// PWA: cache the static app shell so it works offline after first load.
// The service worker only ever handles same-origin app files — documents
// live in IndexedDB and are never fetched or sent anywhere.
void initNative();
// Service worker is for the web PWA only; native apps bundle assets locally.
if (import.meta.env.PROD && !isNativeApp() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js'); });
}
