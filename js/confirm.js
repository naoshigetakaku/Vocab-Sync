/**
 * confirm.js — the one confirmation, as an action sheet: a title, a line of
 * explanation, the action, and Cancel apart from it.
 */

import { openDialog, closeDialog } from './dialog.js';

const dialog = document.getElementById('confirm-dialog');
const titleElement = document.getElementById('confirm-title');
const textElement = document.getElementById('confirm-text');
const cancelButton = document.getElementById('confirm-cancel');
const acceptButton = document.getElementById('confirm-accept');

let pending = null;

function resolve(value) {
  const settle = pending;
  pending = null;
  closeDialog(dialog);
  if (settle) settle(value);
}

export function initConfirm() {
  cancelButton.addEventListener('click', () => resolve(false));
  acceptButton.addEventListener('click', () => resolve(true));

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) resolve(false);
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    resolve(false);
  });
}

/** @returns {Promise<boolean>} true if the action was chosen. */
export function askConfirm(config) {
  return new Promise((settle) => {
    if (pending) pending(false);
    titleElement.textContent = config.title;
    textElement.textContent = config.text || '';
    acceptButton.textContent = config.accept;
    acceptButton.classList.toggle('is-destructive', Boolean(config.destructive));
    pending = settle;
    openDialog(dialog);
  });
}

export function confirmArchive(word) {
  return askConfirm({
    title: 'Archive “' + word.word + '”?',
    text: 'It leaves the list and the cards. Swipe it right in Archived to bring it back.',
    accept: 'Archive',
  });
}

export function confirmDelete(word) {
  return askConfirm({
    title: 'Delete “' + word.word + '”?',
    text: 'It is removed from the spreadsheet too. This cannot be undone.',
    accept: 'Delete',
    destructive: true,
  });
}
