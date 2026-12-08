import { useSyncExternalStore } from 'react'

import { APP } from '@/app.config'

/**
 * The editor's own color theme (never the artwork's): Paper (light),
 * Midnight (the original, in between) and Arcade (dark). The colors are in
 * styles.css under `[data-theme=…]`.
 */
export type Theme = 'paper' | 'midnight' | 'arcade'

export const THEMES: ReadonlyArray<Theme> = ['paper', 'midnight', 'arcade']
export const DEFAULT_THEME: Theme = 'midnight'
export const THEME_KEY = `${APP.storagePrefix}:theme`

/** Themes that use Tailwind's `dark:` variants. */
const DARK: Record<Theme, boolean> = {
  paper: false,
  midnight: true,
  arcade: true,
}

export function isTheme(v: unknown): v is Theme {
  return typeof v === 'string' && (THEMES as ReadonlyArray<string>).includes(v)
}

/**
 * Runs in the page's <head> before it paints, so a saved theme never
 * flashes the default first. Keep in step with applyTheme.
 */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem(${JSON.stringify(
  THEME_KEY,
)});if(${JSON.stringify(THEMES)}.indexOf(t)<0)return;d.dataset.theme=t;d.classList.toggle('dark',t!=='paper');}catch(e){}})()`

function current(): Theme {
  if (typeof document === 'undefined') return DEFAULT_THEME
  const t = document.documentElement.dataset.theme
  return isTheme(t) ? t : DEFAULT_THEME
}

const listeners = new Set<() => void>()

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  root.classList.toggle('dark', DARK[theme])
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Private mode or storage full: the theme still applies for this visit.
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => DEFAULT_THEME)
}

export function isDarkTheme(theme: Theme) {
  return DARK[theme]
}
