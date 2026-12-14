/**
 * settings.js — the connection, first run and afterwards.
 *
 * First run is a screen in front of everything, as on the iPhone: the Web
 * App URL and the passphrase, verified against the sheet before being kept.
 * Afterwards the same two fields live on the Settings tab, with the
 * Background choice above them and the connection's status below.
 *
 * Connecting to a different deployment (a different URL) drops every cached
 * word and queued change, since none of them belong to the new sheet. A new
 * passphrase for the same deployment keeps them.
 */

import { getCredentials, saveCredentials, clearCredentials } from './auth.js';
import { api, getKnownBackendVersion, isBackendStale } from './api.js';
import { REQUIRED_BACKEND_VERSION } from './config.js';
import { reset, getWords, pendingCount } from './store.js';
import { getTheme, setTheme } from './theme.js';
import { toast } from './toast.js';

const URL_PATTERN = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[^/]+\/exec$/;

const app = document.getElementById('app');
const cover = document.getElementById('setup-cover');
const themePicker = document.getElementById('theme-picker');

const forms = {
  setup: {
    form: document.getElementById('setup-form'),
    url: document.getElementById('setup-url'),
    passphrase: document.getElementById('setup-passphrase'),
    error: document.getElementById('setup-error'),
    submit: document.getElementById('setup-connect'),
    spinner: document.getElementById('setup-spinner'),
  },
  settings: {
    form: document.getElementById('settings-form'),
    url: document.getElementById('settings-url'),
    passphrase: document.getElementById('settings-passphrase'),
    error: document.getElementById('settings-error'),
    submit: document.getElementById('settings-save'),
    spinner: document.getElementById('settings-spinner'),
  },
};

const status = {
  words: document.getElementById('status-words'),
  pending: document.getElementById('status-pending'),
  backend: document.getElementById('status-backend'),
  stale: document.getElementById('status-stale'),
  staleText: document.getElementById('status-stale-text'),
};

let onConnected = () => {};
let working = false;

/* --- Fields ---------------------------------------------------------------- */

function paintSubmit(entry) {
  entry.submit.disabled = !entry.url.value.trim() || !entry.passphrase.value.trim();
}

function setWorking(entry, value) {
  working = value;
  entry.submit.hidden = value;
  entry.spinner.hidden = !value;
}

function showError(entry, message) {
  entry.error.textContent = message;
  entry.error.hidden = !message;
  if (!message) return;
  entry.form.classList.remove('is-invalid');
  void entry.form.offsetWidth;
  entry.form.classList.add('is-invalid');
}

/** Puts the stored connection back in the fields, as the native onAppear does. */
function fill(entry) {
  const credentials = getCredentials();
  entry.url.value = credentials ? credentials.url : '';
  entry.passphrase.value = credentials ? credentials.passphrase : '';
  showError(entry, '');
  paintSubmit(entry);
}

/* --- Connecting ------------------------------------------------------------ */

async function connect(entry, isSettings) {
  if (working) return;
  const url = entry.url.value.trim();
  const passphrase = entry.passphrase.value.trim();
  if (!url || !passphrase) return;

  if (!URL_PATTERN.test(url)) {
    showError(entry, 'That does not look like a Web App /exec URL.');
    return;
  }

  const previous = getCredentials();
  showError(entry, '');
  setWorking(entry, true);
  // The request reads the stored pair, so the candidate goes in first and
  // the old one comes back if the sheet refuses it.
  saveCredentials(url, passphrase);

  try {
    await api.list();
    // A different sheet: nothing cached or queued belongs to it.
    if (!previous || previous.url !== url) reset();
    if (isSettings) toast('Saved');
    else hideCover();
    onConnected();
  } catch (error) {
    if (previous) saveCredentials(previous.url, previous.passphrase);
    else clearCredentials();
    showError(entry, error.message);
  } finally {
    setWorking(entry, false);
    paintStatus();
  }
}

/* --- Background ------------------------------------------------------------ */

function paintTheme() {
  const value = getTheme();
  const options = Array.from(themePicker.querySelectorAll('.segmented__option'));
  options.forEach((option) => {
    option.setAttribute('aria-checked', option.dataset.value === value ? 'true' : 'false');
  });
  themePicker.style.setProperty('--index', String(Math.max(0, options.findIndex((o) => o.dataset.value === value))));
}

/* --- Status ---------------------------------------------------------------- */

export function paintStatus() {
  status.words.textContent = String(getWords().length);
  status.pending.textContent = String(pendingCount());
  const version = getKnownBackendVersion() || null;
  status.backend.textContent = version === null ? '—' : 'v' + version;

  const stale = isBackendStale();
  status.stale.hidden = !stale;
  if (stale) {
    status.staleText.textContent = 'This deployment predates v' + REQUIRED_BACKEND_VERSION
      + '. Paste the current Code.gs, run setup(), and deploy a new version.';
  }
}

/* --- Showing --------------------------------------------------------------- */

/** The Settings tab has come up. */
export function enterSettings() {
  fill(forms.settings);
  paintTheme();
  paintStatus();
}

export function isCoverShown() {
  return !cover.hidden;
}

/** First run, or the sheet has refused the stored passphrase. */
export function showCover() {
  fill(forms.setup);
  cover.hidden = false;
  app.inert = true;
  setTimeout(() => (forms.setup.url.value ? forms.setup.passphrase : forms.setup.url).focus(), 250);
}

function hideCover() {
  cover.hidden = true;
  app.inert = false;
}

export function initSettings(options) {
  onConnected = options.onConnected || (() => {});

  [['setup', false], ['settings', true]].forEach(([key, isSettings]) => {
    const entry = forms[key];
    entry.form.addEventListener('submit', (event) => {
      event.preventDefault();
      connect(entry, isSettings);
    });
    [entry.url, entry.passphrase].forEach((field) => {
      field.addEventListener('input', () => paintSubmit(entry));
    });
    // A URL is one line: Return submits rather than breaking it.
    entry.url.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        entry.passphrase.focus();
      }
    });
    paintSubmit(entry);
  });

  themePicker.addEventListener('click', (event) => {
    const option = event.target.closest('.segmented__option');
    if (!option) return;
    setTheme(option.dataset.value);
    paintTheme();
  });
  paintTheme();
}
