/**
 * list.js — every word, newest or oldest first, by name only.
 *
 * As in the native app's WordListView: the All / Archived control sits at
 * the top of the list and scrolls with it; a row is the word in its own
 * colour, faded while the sheet has not confirmed it; swipe left to archive,
 * right (under Archived) to restore. On iPad the chosen row stays
 * highlighted, since the word shows beside the list.
 */

import { getLiveWords, getArchivedWords } from './store.js';
import { sortWords } from './sort.js';
import { isArchivedFilter, isWide } from './view.js';
import { DEFAULT_COLOR } from './config.js';
import { icon, iconSpan } from './icons.js';

const listElement = document.getElementById('word-list');
const emptyElement = document.getElementById('list-empty');
const emptyIcon = document.getElementById('list-empty-icon');
const emptyTitle = document.getElementById('list-empty-title');
const emptyText = document.getElementById('list-empty-text');
const emptyAdd = document.getElementById('list-empty-add');

let lastSignature = '';
let selectedId = null;

function action(kind) {
  const restore = kind === 'restore';
  const element = document.createElement('span');
  element.className = 'word-item__action word-item__action--' + kind;
  element.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = restore ? 'Restore' : 'Archive';
  const glyph = iconSpan(restore ? 'restore' : 'archivebox');
  if (restore) element.append(glyph, label);
  else element.append(label, glyph);
  return element;
}

function buildRow(word) {
  const item = document.createElement('li');
  item.className = 'word-item';
  if (word.id === selectedId) item.classList.add('is-selected');

  item.appendChild(action('restore'));
  item.appendChild(action('archive'));

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'word-row';
  if (word.pending) button.classList.add('is-pending');
  button.dataset.id = word.id;
  button.dataset.color = word.color || DEFAULT_COLOR;

  const text = document.createElement('span');
  text.className = 'word-row__text';
  text.textContent = word.word;
  button.appendChild(text);

  item.appendChild(button);
  return item;
}

export function visibleWords() {
  return sortWords(isArchivedFilter() ? getArchivedWords() : getLiveWords());
}

function signatureOf(words) {
  return [isArchivedFilter(), isWide(), selectedId].join('|') + '\n' + words
    .map((word) => [word.id, word.word, word.color, word.pending ? 1 : 0].join('\t'))
    .join('\n');
}

function paintEmpty(count) {
  const archived = isArchivedFilter();
  emptyElement.hidden = count !== 0;
  if (count !== 0) return;

  emptyIcon.replaceChildren(icon(archived ? 'archivebox' : 'book'));
  emptyTitle.textContent = archived ? 'Nothing archived' : 'No words yet';
  emptyText.textContent = archived
    ? 'Swipe a word left to put it here.'
    : (isWide() ? 'Tap + to add one.' : 'Hold the List tab to add one.');
  emptyAdd.hidden = archived;
}

export function renderList() {
  const words = visibleWords();
  paintEmpty(words.length);

  const signature = signatureOf(words);
  if (signature === lastSignature) return;
  lastSignature = signature;

  const fragment = document.createDocumentFragment();
  words.forEach((word) => fragment.appendChild(buildRow(word)));
  listElement.replaceChildren(fragment);
}

/** The row to keep highlighted on iPad; null for none. */
export function setSelected(id) {
  selectedId = id;
  renderList();
}

export function initList(handlers) {
  listElement.addEventListener('click', (event) => {
    const row = event.target.closest('.word-row');
    if (row && row.dataset.id) handlers.onSelect(row.dataset.id);
  });
  emptyAdd.addEventListener('click', handlers.onAdd);
}
