// Appearance: Lamplight (dark) or the light theme. "auto" follows the device.
// The choice stays on this device; storage can be unavailable in private browsers.
const KEY = 'bsd-appearance'
export const APPEARANCES = [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Lamplight']]

export function savedAppearance() {
  try { const v = localStorage.getItem(KEY); return APPEARANCES.some(([k]) => k === v) ? v : 'auto' } catch { return 'auto' }
}

export function resolvedScheme(choice, prefersDark) {
  return choice === 'dark' || (choice === 'auto' && prefersDark) ? 'dark' : 'light'
}

const media = () => window.matchMedia('(prefers-color-scheme: dark)')
function apply() {
  const scheme = resolvedScheme(savedAppearance(), media().matches)
  document.documentElement.setAttribute('data-scheme', scheme)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scheme === 'dark' ? '#181613' : '#F7F6F3')
}

export function setAppearance(choice) {
  try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice) } catch { /* applies for this visit only */ }
  apply()
}

export function initializeTheme() {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-mode')
  try { localStorage.removeItem('bsd-theme'); localStorage.removeItem('bsd-mode') } catch { /* nothing to clear */ }
  apply()
  media().addEventListener('change', apply)
}
