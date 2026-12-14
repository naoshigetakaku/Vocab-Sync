/**
 * detail.js — every field of one word.
 *
 * On a phone it is a sheet that comes up to half height; on iPad (and any
 * window as wide) it is the pane beside the list. Either way the bar along
 * the top holds Close (sheet only), Archive or Restore, Delete, and Edit;
 * below come the part of speech, the word in its colour, the YouGlish link,
 * and the definition and note. Same as the native WordDetailView.
 */

import {
  getWord, deleteWord, setArchived, isArchived, isAwaitingId,
} from './store.js';
import { DEFAULT_COLOR } from './config.js';
import { openDialog, closeDialog, wireDismiss } from './dialog.js';
import { confirmDelete } from './confirm.js';
import { wordLinks } from './links.js';
import { iconSpan } from './icons.js';
import { isWide } from './view.js';
import { toast } from './toast.js';

const dialog = document.getElementById('detail-dialog');
const sheetBar = document.getElementById('detail-sheet-bar');
const sheetBody = document.getElementById('detail-sheet-body');
const pane = document.getElementById('detail-pane-content');
const paneBar = document.getElementById('detail-pane-bar');
const paneBody = document.getElementById('detail-pane-body');
const placeholder = document.getElementById('detail-placeholder');

/** The word on show, in the sheet or the pane. */
let currentId = null;
let handlers = { onEdit: () => {}, onSelect: () => {} };

function barButton(name, label, extra) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bar-button' + (extra ? ' ' + extra : '');
  button.setAttribute('aria-label', label);
  button.title = label;
  button.appendChild(iconSpan(name));
  return button;
}

function block(title, text) {
  const section = document.createElement('section');
  section.className = 'detail-block';
  const heading = document.createElement('h3');
  heading.className = 'detail-block__title';
  heading.textContent = title;
  const body = document.createElement('p');
  body.className = 'detail-block__text';
  body.textContent = text;
  section.append(heading, body);
  return section;
}

/** The word's own fields: shared by the sheet, the pane and the card backs. */
export function buildContent(word) {
  const content = document.createElement('div');
  content.className = 'detail-content';

  const tags = document.createElement('div');
  tags.className = 'detail-content__tags';
  if (word.pos) {
    const pos = document.createElement('span');
    pos.className = 'pos-badge';
    pos.textContent = word.pos;
    tags.appendChild(pos);
  }
  if (isArchived(word)) {
    const label = document.createElement('span');
    label.className = 'archived-label';
    label.append(iconSpan('archivebox'), document.createTextNode('Archived'));
    tags.appendChild(label);
  }
  content.appendChild(tags);

  const title = document.createElement('h2');
  title.className = 'detail-content__word';
  title.dataset.color = word.color || DEFAULT_COLOR;
  title.textContent = word.word;
  content.appendChild(title);

  content.appendChild(wordLinks(word));
  if (word.definition) content.appendChild(block('Definition', word.definition));
  if (word.note) content.appendChild(block('Note', word.note));
  return content;
}

function buildBar(bar, word, inline) {
  const items = [];
  if (!inline) {
    const close = barButton('xmark', 'Close');
    close.addEventListener('click', closeWord);
    items.push(close);
  }

  const spacer = document.createElement('span');
  spacer.className = 'toolbar__spacer';
  items.push(spacer);

  const archived = isArchived(word);
  const group = document.createElement('div');
  group.className = 'bar-group';
  const archive = barButton(archived ? 'restore' : 'archivebox', archived ? 'Restore' : 'Archive');
  archive.addEventListener('click', () => toggleArchived(word.id));
  const remove = barButton('trash', 'Delete', 'bar-button--danger');
  remove.addEventListener('click', () => removeWord(word.id));
  group.append(archive, remove);
  items.push(group);

  const edit = barButton('pencil', 'Edit', 'bar-button--prominent');
  edit.addEventListener('click', () => editWord(word.id));
  items.push(edit);

  bar.replaceChildren(...items);
}

function paint() {
  const word = currentId && getWord(currentId);
  const inline = isWide();

  if (inline) {
    placeholder.hidden = Boolean(word);
    pane.hidden = !word;
  }
  if (!word) return;

  const bar = inline ? paneBar : sheetBar;
  const body = inline ? paneBody : sheetBody;
  buildBar(bar, word, inline);
  body.replaceChildren(buildContent(word));
}

/** Shows a word: beside the list with room to spare, else on the sheet. */
export function showWord(id) {
  if (!getWord(id)) return;
  const changed = id !== currentId;
  currentId = id;
  paint();
  if (isWide()) {
    if (changed) paneBody.scrollTop = 0;
    handlers.onSelect(id);
  } else {
    sheetBody.scrollTop = 0;
    openDialog(dialog);
  }
}

export function closeWord() {
  currentId = null;
  if (dialog.open) closeDialog(dialog);
  placeholder.hidden = false;
  pane.hidden = true;
  handlers.onSelect(null);
}

/** Re-reads the word after any change in the store; closes if it is gone. */
export function syncDetail() {
  if (!currentId) return;
  if (!getWord(currentId)) {
    closeWord();
    return;
  }
  if (isWide() || dialog.open) paint();
}

/** Moves the word between the sheet and the pane as the window resizes. */
export function relayoutDetail(wide) {
  if (!currentId) {
    placeholder.hidden = false;
    pane.hidden = true;
    return;
  }
  if (wide) {
    if (dialog.open) closeDialog(dialog);
    paint();
    handlers.onSelect(currentId);
  } else {
    handlers.onSelect(null);
    paint();
    openDialog(dialog);
  }
}

function toggleArchived(id) {
  const word = getWord(id);
  if (!word) return;
  const on = !isArchived(word);
  setArchived(id, on).catch((error) => toast(error.message));
  // Archived, it has left the list it was chosen from.
  if (on) closeWord();
}

async function removeWord(id) {
  const word = getWord(id);
  if (!word || !(await confirmDelete(word))) return;
  closeWord();
  deleteWord(id).catch((error) => toast(error.message));
}

function editWord(id) {
  if (isAwaitingId(id)) {
    toast('Still saving — try again in a moment.');
    return;
  }
  if (isWide()) {
    handlers.onEdit(id);
    return;
  }
  // The sheet goes down first; the editor comes up in its place.
  currentId = null;
  handlers.onSelect(null);
  closeDialog(dialog).then(() => handlers.onEdit(id));
}

export function initDetail(options) {
  handlers = Object.assign(handlers, options);
  wireDismiss(dialog, () => {
    currentId = null;
    handlers.onSelect(null);
  });
}
