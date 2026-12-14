/**
 * app.js — bootstrap and event wiring.
 *
 * The web app is laid out and behaves like the native iPhone and iPad apps:
 *
 *   - three tabs, List, Cards and Settings, in a bar that floats at the
 *     bottom (at the top on iPad). The List tab is labelled with the order in
 *     force; choosing it again flips the order, and holding it down adds a
 *     word. Choosing Cards again goes back to the first card, or from the
 *     first card deals a new deck.
 *   - with room to spare the list and the chosen word sit side by side and a
 *     + button adds a word.
 *   - nothing waits on Apps Script: every change is applied locally first
 *     and queued if the sheet cannot be reached (see store.js).
 */

import { hasCredentials } from './auth.js';
import { isRetryable } from './api.js';
import {
  subscribe, refresh, reset, getWord, setArchived, isArchived, flush, pendingCount, isSyncing,
} from './store.js';
import { FILTERS } from './config.js';
import {
  subscribeView, getFilter, setFilter, getTab, setTab, TABS, isWide, onWideChange,
} from './view.js';
import { initList, renderList, setSelected } from './list.js';
import { initCards, renderCards, enterCards, reselectCards, reshuffle } from './cards.js';
import { initDetail, showWord, syncDetail, relayoutDetail } from './detail.js';
import { initForm, openCreateForm, openEditForm } from './form.js';
import { initSettings, enterSettings, paintStatus, showCover, isCoverShown } from './settings.js';
import { initInstallHint } from './install-hint.js';
import { initSort, cycleSort, getSortLabel, getSortTab } from './sort.js';
import { initConfirm, confirmArchive } from './confirm.js';
import { enableRowSwipe, LEFT } from './swipe-row.js';
import { hydrateIcons } from './icons.js';
import { applyTheme } from './theme.js';
import { toast } from './toast.js';

const screens = {
  list: document.getElementById('screen-list'),
  cards: document.getElementById('screen-cards'),
  settings: document.getElementById('screen-settings'),
};
const tabbar = document.getElementById('tabbar');
const listTab = document.getElementById('tab-list');
const listBadge = document.getElementById('tab-list-badge');
const listTitle = document.getElementById('tab-list-title');
const listScroller = document.getElementById('list-scroller');
const wordList = document.getElementById('word-list');
const filterElement = document.getElementById('filter');
const addButton = document.getElementById('add-button');
const syncButton = document.getElementById('sync-button');
const syncLabel = document.getElementById('sync-label');
const shuffleButton = document.getElementById('shuffle-button');

/** Holding the List tab this long adds a word. */
const HOLD_MS = 350;

let shownTab = null;
/** When the List tab was last held down: the release must not also flip the order. */
let heldAt = 0;

/* --- Sync ----------------------------------------------------------------- */

/**
 * Pull from the sheet. `quiet` keeps offline-style failures to itself;
 * anything the server actively refused is always said.
 */
async function sync(quiet) {
  if (isSyncing() || !hasCredentials()) return;
  try {
    await refresh();
  } catch (error) {
    if (error.code === 'UNAUTHORIZED' || error.code === 'NOT_CONFIGURED') {
      reset();
      toast(error.message);
      showCover();
    } else if (!quiet || !isRetryable(error)) {
      toast(error.message);
    }
  }
}

function paintSyncButton() {
  const count = pendingCount();
  const busy = isSyncing();
  syncButton.hidden = !(count > 0 || busy);
  syncButton.classList.toggle('is-syncing', busy);
  syncLabel.textContent = count + ' waiting';
}

/* --- Tabs ----------------------------------------------------------------- */

function paintTabbar() {
  const tab = getTab();
  tabbar.style.setProperty('--tab-index', String(TABS.indexOf(tab)));
  tabbar.querySelectorAll('.tabbar__tab').forEach((button) => {
    const active = button.dataset.tab === tab;
    button.setAttribute('aria-current', active ? 'page' : 'false');
  });

  const sort = getSortTab();
  listBadge.textContent = sort.badge;
  listTitle.textContent = sort.title;
  listTab.setAttribute('aria-label', getSortLabel());
}

function paintFilter() {
  const filter = getFilter();
  const index = Math.max(0, FILTERS.findIndex((entry) => entry.value === filter));
  filterElement.style.setProperty('--index', String(index));
  filterElement.querySelectorAll('.segmented__option').forEach((option) => {
    option.setAttribute('aria-selected', option.dataset.value === filter ? 'true' : 'false');
  });
}

function showTab() {
  const tab = getTab();
  const changed = tab !== shownTab;
  shownTab = tab;

  Object.entries(screens).forEach(([name, screen]) => {
    screen.hidden = name !== tab;
  });

  if (changed) {
    const screen = screens[tab];
    screen.classList.remove('is-entering');
    void screen.offsetWidth;
    screen.classList.add('is-entering');
    if (tab === 'cards') enterCards();
    if (tab === 'settings') enterSettings();
  }
}

function renderAll() {
  paintTabbar();
  paintFilter();
  paintSyncButton();
  showTab();
  renderList();
  renderCards();
  syncDetail();
  paintStatus();
}

/** Flips the list's order: shows at once, from the first word. */
function flipOrder() {
  cycleSort();
  listBadge.classList.remove('is-changed');
  void listBadge.offsetWidth;
  listBadge.classList.add('is-changed');
  listScroller.scrollTop = 0;
}

function wireTabbar() {
  tabbar.addEventListener('click', (event) => {
    const button = event.target.closest('.tabbar__tab');
    if (!button) return;
    const wanted = button.dataset.tab;
    const already = getTab() === wanted;

    if (wanted === 'list' && already) {
      if (Date.now() - heldAt > 1500) flipOrder();
      return;
    }
    if (wanted === 'cards' && already) {
      reselectCards();
      return;
    }
    setTab(wanted);
  });

  // Holding the List tab down adds a word (phone only: on iPad there is +).
  let timer = 0;
  const cancel = () => clearTimeout(timer);
  listTab.addEventListener('pointerdown', (event) => {
    if (isWide() || event.button > 0) return;
    cancel();
    timer = setTimeout(() => {
      heldAt = Date.now();
      if (navigator.vibrate) navigator.vibrate(10);
      openCreateForm();
    }, HOLD_MS);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((name) => listTab.addEventListener(name, cancel));
  listTab.addEventListener('contextmenu', (event) => event.preventDefault());
}

/* --- Large titles ---------------------------------------------------------- */

/** The small title shows in the bar once the large one has scrolled under it. */
function wireLargeTitles() {
  document.querySelectorAll('.scroller').forEach((scroller) => {
    const navbar = scroller.querySelector('.navbar');
    const title = scroller.querySelector('.large-title');
    if (!navbar || !title) return;
    const update = () => {
      if (!scroller.clientHeight) return;
      const collapsed = scroller.scrollTop > title.offsetTop + title.offsetHeight - navbar.offsetHeight - 4;
      navbar.classList.toggle('is-collapsed', collapsed);
    };
    scroller.addEventListener('scroll', update, { passive: true });
    // A hidden screen measures as nothing: look again once it has a size.
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(scroller);
    update();
  });
}

/* --- Archiving by swipe ---------------------------------------------------- */

function allowsSwipe(id, direction) {
  const word = getWord(id);
  if (!word) return false;
  return direction === LEFT ? !isArchived(word) : isArchived(word);
}

/** Left archives, after asking; right (under Archived) restores at once. */
async function performSwipe(id, direction) {
  const archiving = direction === LEFT;
  const word = getWord(id);
  if (!word) return;
  if (archiving && !(await confirmArchive(word))) return;
  setArchived(id, archiving).catch((error) => {
    toast(error.message);
    renderList();
  });
}

/* --- Service worker -------------------------------------------------------- */

/**
 * A new worker installs, activates and claims this page on its own; all that
 * is left here is to reload once so the running code matches the shell that
 * has just taken over — never while something is being typed.
 */
function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  navigator.serviceWorker.register('./sw.js').catch(() => {});

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    const busy = () => document.querySelector('dialog[open]') || isCoverShown();
    if (!busy()) {
      window.location.reload();
      return;
    }
    const retry = setInterval(() => {
      if (busy()) return;
      clearInterval(retry);
      window.location.reload();
    }, 1000);
  });
}

/* --- Start ----------------------------------------------------------------- */

function wireUi() {
  applyTheme();
  hydrateIcons();

  subscribe(renderAll);
  subscribeView(renderAll);

  initConfirm();
  initList({ onSelect: showWord, onAdd: openCreateForm });
  initCards();
  initDetail({ onEdit: openEditForm, onSelect: setSelected });
  initForm();
  initSettings({ onConnected: () => sync(false) });
  initSort(renderAll);
  initInstallHint();

  wireTabbar();
  wireLargeTitles();

  addButton.addEventListener('click', openCreateForm);
  syncButton.addEventListener('click', () => sync(false));
  shuffleButton.addEventListener('click', reshuffle);

  filterElement.addEventListener('click', (event) => {
    const option = event.target.closest('.segmented__option');
    if (option) setFilter(option.dataset.value);
  });

  enableRowSwipe(wordList, {
    canSwipe: () => getTab() === 'list',
    allows: allowsSwipe,
    // Archiving asks first, so the row goes back into place for the question.
    stays: (id, direction) => direction === LEFT,
    perform: performSwipe,
  });

  onWideChange((wide) => {
    relayoutDetail(wide);
    renderAll();
  });

  // Back in front: pull; going away: push what is queued.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync(true);
    else flush().catch(() => {});
  });
  window.addEventListener('online', () => sync(true));

  // Paint the cached words first, then reconcile with the sheet.
  renderAll();

  if (hasCredentials()) sync(true);
  else showCover();
}

function start() {
  // The updater has to run even when the interface fails to come up, or one
  // bad release could never be replaced by a good one.
  try {
    wireUi();
  } catch (error) {
    console.error('VocabSync: interface failed to initialise.', error);
  }
  initServiceWorker();
}

start();
