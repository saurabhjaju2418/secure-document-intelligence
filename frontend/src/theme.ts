// Theme choice — fully on-device (localStorage only, no network).
// Options (Saurabh's standing rule for every app):
//   current — the original VaultFind look, exactly as shipped
//             (platform-adaptive tokens, follows the OS light/dark)
//   system  — explicitly follow the device light/dark setting
//   dark    — always dark
//   day     — always light (day mode)
// Default is "current" so existing users see no change until they pick.
export type ThemeChoice = 'current' | 'system' | 'dark' | 'day';
export const THEME_CHOICES: ThemeChoice[] = ['current', 'system', 'dark', 'day'];
export const DEFAULT_THEME: ThemeChoice = 'current';
const STORAGE_KEY = 'vaultfind-theme';

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === 'current' || value === 'system' || value === 'dark' || value === 'day';
}

/** Saved choice on this device, else the original (current) theme. */
export function initialTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isThemeChoice(saved)) return saved;
  } catch { /* storage unavailable: fall through to current */ }
  return DEFAULT_THEME;
}

export function saveTheme(choice: ThemeChoice): void {
  try { localStorage.setItem(STORAGE_KEY, choice); } catch { /* choice just won't persist */ }
}

/**
 * Apply via <html data-theme>. "current" removes the attribute so the
 * original CSS applies untouched; "system" sets it but has no override
 * rules, so prefers-color-scheme decides; "dark"/"day" force tokens.
 */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'current') delete root.dataset.theme;
  else root.dataset.theme = choice;
}
