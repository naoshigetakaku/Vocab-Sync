/**
 * view.js — what the screen is showing.
 *
 *   - which words the list shows, All or Archived;
 *   - which tab is up: the list, the cards or Settings.
 *
 * Both are remembered across launches, as the native apps remember theirs.
 */

import { FILTERS, FILTER_ARCHIVED, STORAGE_KEYS } from './config.js';
import { readJson, writeJson } from './storage.js';

export const TABS = ['list', 'cards', 'settings'];

const listeners = new Set();

let filter = readJson(STORAGE_KEYS.filter, 'all');
if (!FILTERS.some((entry) => entry.value === filter)) filter = 'all';

let tab = readJson(STORAGE_KEYS.tab, 'list');
if (!TABS.includes(tab)) tab = 'list';

export function subscribeView(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((listener) => listener());
}

/** 'all' or 'archived'. */
export function getFilter() {
  return filter;
}

export function setFilter(next) {
  if (!FILTERS.some((entry) => entry.value === next) || next === filter) return;
  filter = next;
  writeJson(STORAGE_KEYS.filter, filter);
  emit();
}

export function isArchivedFilter() {
  return filter === FILTER_ARCHIVED;
}

/** 'list', 'cards' or 'settings'. */
export function getTab() {
  return tab;
}

export function setTab(next) {
  if (!TABS.includes(next) || next === tab) return;
  tab = next;
  writeJson(STORAGE_KEYS.tab, tab);
  emit();
}

/** The iPad layout: the native app's regular size class. */
const wideQuery = window.matchMedia('(min-width: 768px)');

export function isWide() {
  return wideQuery.matches;
}

export function onWideChange(listener) {
  wideQuery.addEventListener('change', () => listener(wideQuery.matches));
}
