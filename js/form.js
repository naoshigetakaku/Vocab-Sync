/**
 * form.js — add / edit, on a full-height sheet.
 *
 * Laid out like the native WordEditor: Cancel and Save in the bar, then
 * grouped sections for the word (with its part of speech as a menu), the
 * definition, the note and the colour. Save is only available once there is
 * a word. The sheet goes down at once and the change is applied in the
 * background, as everywhere else: the row is on screen before the sheet has
 * answered, and a refusal comes back as a toast.
 */

import { PARTS_OF_SPEECH, WORD_COLORS, DEFAULT_COLOR } from './config.js';
import { createWord, updateWord, getWord } from './store.js';
import { openDialog, closeDialog, wireDismiss } from './dialog.js';
import { iconSpan } from './icons.js';
import { toast } from './toast.js';

const dialog = document.getElementById('form-dialog');
const form = document.getElementById('word-form');
const titleElement = document.getElementById('form-title');
const wordField = document.getElementById('field-word');
const posButton = document.getElementById('field-pos');
const posValue = document.getElementById('field-pos-value');
const posMenu = document.getElementById('pos-menu');
const definitionField = document.getElementById('field-definition');
const noteField = document.getElementById('field-note');
const colorField = document.getElementById('field-color');
const errorElement = document.getElementById('form-error');
const submitButton = document.getElementById('form-submit');
const cancelButton = document.getElementById('form-cancel');

let editingId = null;
let pos = PARTS_OF_SPEECH[0];
let color = DEFAULT_COLOR;

/* --- Colour ---------------------------------------------------------------- */

function buildSwatches() {
  const fragment = document.createDocumentFragment();
  WORD_COLORS.forEach((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.dataset.color = option.value;
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', 'false');
    button.setAttribute('aria-label', option.label);

    const dot = document.createElement('span');
    dot.className = 'swatch__dot';
    if (option.value === DEFAULT_COLOR) dot.textContent = 'A';
    button.appendChild(dot);
    fragment.appendChild(button);
  });
  colorField.replaceChildren(fragment);
}

function setColor(value) {
  color = WORD_COLORS.some((option) => option.value === value) ? value : DEFAULT_COLOR;
  colorField.querySelectorAll('.swatch').forEach((swatch) => {
    swatch.setAttribute('aria-checked', swatch.dataset.color === color ? 'true' : 'false');
  });
  // The word itself takes the colour as it is picked.
  wordField.dataset.color = color;
}

/* --- Part of speech -------------------------------------------------------- */

function setPos(value) {
  pos = PARTS_OF_SPEECH.includes(value) ? value : PARTS_OF_SPEECH[0];
  posValue.textContent = pos;
}

function closeMenu() {
  posMenu.hidden = true;
  posButton.setAttribute('aria-expanded', 'false');
}

function openMenu() {
  const fragment = document.createDocumentFragment();
  PARTS_OF_SPEECH.forEach((value) => {
    const item = document.createElement('li');
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'menu__option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', value === pos ? 'true' : 'false');
    option.dataset.value = value;
    option.append(iconSpan('checkmark', 'menu__check'), document.createTextNode(value));
    item.appendChild(option);
    fragment.appendChild(item);
  });
  posMenu.replaceChildren(fragment);

  // Beside the button, right edges lined up, inside the sheet.
  const sheet = dialog.getBoundingClientRect();
  const anchor = posButton.getBoundingClientRect();
  posMenu.hidden = false;
  const height = posMenu.offsetHeight;
  const below = anchor.bottom - sheet.top + 6;
  const top = below + height > sheet.height - 8 ? Math.max(8, anchor.top - sheet.top - height - 6) : below;
  posMenu.style.top = top + 'px';
  posMenu.style.right = Math.max(8, sheet.right - anchor.right) + 'px';
  posButton.setAttribute('aria-expanded', 'true');

  const selected = posMenu.querySelector('[aria-selected="true"]');
  if (selected) selected.focus({ preventScroll: true });
}

/* --- Open / save ----------------------------------------------------------- */

function paintSave() {
  submitButton.disabled = !wordField.value.trim();
}

function clearError() {
  errorElement.hidden = true;
  errorElement.textContent = '';
}

function showError(message) {
  errorElement.textContent = message;
  errorElement.hidden = false;
  form.classList.remove('is-invalid');
  void form.offsetWidth;
  form.classList.add('is-invalid');
}

function open(title) {
  titleElement.textContent = title;
  closeMenu();
  clearError();
  paintSave();
  form.scrollTop = 0;
  openDialog(dialog);
}

export function openCreateForm() {
  editingId = null;
  form.reset();
  setPos(PARTS_OF_SPEECH[0]);
  setColor(DEFAULT_COLOR);
  open('New word');
  setTimeout(() => wordField.focus(), 340);
}

export function openEditForm(id) {
  const word = getWord(id);
  if (!word) return;
  editingId = id;
  wordField.value = word.word || '';
  setPos(word.pos);
  definitionField.value = word.definition || '';
  noteField.value = word.note || '';
  setColor(word.color || DEFAULT_COLOR);
  open('Edit word');
}

function save() {
  const fields = {
    word: wordField.value.trim(),
    pos,
    definition: definitionField.value.trim(),
    note: noteField.value.trim(),
    color,
  };
  if (!fields.word) {
    showError('Word is required.');
    return;
  }

  const id = editingId;
  editingId = null;
  closeDialog(dialog);

  if (id) {
    updateWord(Object.assign({ id }, fields)).catch((error) => toast(error.message));
  } else {
    // Optimistic: the row is on screen before the sheet has answered.
    createWord(fields).catch((error) => toast(error.message));
  }
}

export function initForm() {
  buildSwatches();
  setColor(DEFAULT_COLOR);
  setPos(PARTS_OF_SPEECH[0]);

  colorField.addEventListener('click', (event) => {
    const swatch = event.target.closest('.swatch');
    if (swatch) setColor(swatch.dataset.color);
  });

  posButton.addEventListener('click', (event) => {
    event.stopPropagation();
    if (posMenu.hidden) openMenu();
    else closeMenu();
  });

  posMenu.addEventListener('click', (event) => {
    const option = event.target.closest('.menu__option');
    if (!option) return;
    setPos(option.dataset.value);
    closeMenu();
    posButton.focus({ preventScroll: true });
  });

  posMenu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      posButton.focus({ preventScroll: true });
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const options = Array.from(posMenu.querySelectorAll('.menu__option'));
    const at = options.indexOf(document.activeElement);
    const next = options[(at + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length];
    next.focus({ preventScroll: true });
  });

  dialog.addEventListener('click', (event) => {
    if (!posMenu.hidden && !posMenu.contains(event.target)) closeMenu();
  });
  form.addEventListener('scroll', closeMenu, { passive: true });

  wireDismiss(dialog, () => {
    editingId = null;
    closeMenu();
  });

  cancelButton.addEventListener('click', () => {
    editingId = null;
    closeMenu();
    closeDialog(dialog);
  });

  wordField.addEventListener('input', () => {
    clearError();
    paintSave();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
}
