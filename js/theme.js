/**
 * theme.js — the Background choice in Settings.
 *
 * Default keeps the system colours; Dim swaps dark mode's black for the soft
 * greys of Notion's dark mode (see css/app.css). In light mode both look the
 * same. Same key and values as the native apps' AppTheme.
 */

import { STORAGE_KEYS } from './config.js';
import { readJson, writeJson } from './storage.js';

export const THEMES = ['standard', 'dim'];

let current = readJson(STORAGE_KEYS.theme, 'standard');
if (!THEMES.includes(current)) current = 'standard';

export function getTheme() {
  return current;
}

export function applyTheme() {
  document.documentElement.dataset.theme = current;
  // The status bar and the browser chrome follow the page colour.
  const dark = document.querySelector('meta[name="theme-color"][media*="dark"]');
  if (dark) dark.setAttribute('content', current === 'dim' ? '#191919' : '#000000');
}

export function setTheme(value) {
  if (!THEMES.includes(value) || value === current) return;
  current = value;
  writeJson(STORAGE_KEYS.theme, current);
  applyTheme();
}
