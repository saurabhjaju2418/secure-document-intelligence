// Optional gem accent pack (10 themes) — original, by Saurabh Jaju.
// Default = app's original look; picking a gem only overrides accent
// CSS variables. Choice saved on-device only, no network.
export const GEM_THEMES = [
  { id:'sapphire', name:'Sapphire', accent:'#2563eb', accent2:'#38bdf8', onPrimary:'#ffffff' },
  { id:'emerald', name:'Emerald', accent:'#059669', accent2:'#34d399', onPrimary:'#111318' },
  { id:'rubellite', name:'Rubellite', accent:'#db2777', accent2:'#f472b6', onPrimary:'#ffffff' },
  { id:'topaz', name:'Topaz', accent:'#d97706', accent2:'#fbbf24', onPrimary:'#111318' },
  { id:'amethyst', name:'Amethyst', accent:'#7c3aed', accent2:'#a78bfa', onPrimary:'#ffffff' },
  { id:'aquamarine', name:'Aquamarine', accent:'#0891b2', accent2:'#22d3ee', onPrimary:'#111318' },
  { id:'peridot', name:'Peridot', accent:'#65a30d', accent2:'#a3e635', onPrimary:'#111318' },
  { id:'tourmaline', name:'Tourmaline', accent:'#0d9488', accent2:'#f472b6', onPrimary:'#111318' },
  { id:'onyx', name:'Onyx', accent:'#475569', accent2:'#94a3b8', onPrimary:'#ffffff' },
  { id:'diamond', name:'Diamond', accent:'#64748b', accent2:'#cbd5e1', onPrimary:'#ffffff' },
] as const;
const KEY = 'vaultfind-gem';
// --vf-gem-ink: gem colour mixed toward the theme text colour, so gem-coloured
// TEXT stays readable (>=5:1, test-checked for all 10 gems) in dark AND day.
// Raw accent is for fills/borders/glows only — as text it fails on one theme
// or the other for several gems (e.g. onyx on dark 2.5:1, topaz on day 3.2:1).
const VARS = ['--vf-primary','--vf-on-primary','--vf-primary-container','--vf-on-primary-container','--gl-accent','--vf-gem-accent','--vf-gem-accent2','--vf-gem-ink'];
export function initialGem(): string {
  try { const s = localStorage.getItem(KEY);
    if (s && (s === 'default' || GEM_THEMES.some(g => g.id === s))) return s; } catch { /* ignore */ }
  return 'default';
}
export function applyGem(id: string): void {
  const root = document.documentElement;
  const gem = GEM_THEMES.find(g => g.id === id);
  for (const v of VARS) {
    if (gem) root.style.setProperty(v,
      v === '--vf-on-primary' ? gem.onPrimary
      : v === '--vf-primary-container' ? `color-mix(in srgb, ${gem.accent} 22%, var(--vf-surface))`
      : v === '--vf-on-primary-container' ? `color-mix(in srgb, ${gem.accent} 45%, var(--vf-text))`
      : v === '--vf-gem-ink' ? `color-mix(in srgb, ${gem.accent} 55%, var(--vf-text))`
      : v.endsWith('2') ? gem.accent2 : gem.accent);
    else root.style.removeProperty(v);
  }
  if (gem) root.dataset.gem = gem.id; else delete root.dataset.gem;
  try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
}
