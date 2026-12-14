/**
 * cards.js — the same words one card at a time, shuffled; a tap turns a card
 * over.
 *
 * As in the native CardsView: every card is the same height and shorter
 * than the screen, so the ones before and after peek in above and below,
 * blurred, shrunk and faded the further they are from the middle. The count
 * ("3 of 40") sits under the title. A card left turned over goes back face
 * up once it scrolls away. Choosing Cards again goes back to the first card,
 * or from the first card deals a new deck. Space turns the card in the
 * middle and the arrow keys move through the deck.
 *
 * The deck is every live word, whatever the list's All / Archived choice.
 * Its order is kept as words come and go: new ones go in at random, gone
 * ones drop out.
 */

import { getLiveWords } from './store.js';
import { DEFAULT_COLOR } from './config.js';
import { wordLinks } from './links.js';
import { isWide } from './view.js';

const screen = document.getElementById('screen-cards');
const deckElement = document.getElementById('cards');
const emptyElement = document.getElementById('cards-empty');
const spinner = document.getElementById('cards-spinner');
const countElement = document.getElementById('cards-count');
const cornerCount = document.getElementById('cards-count-corner');
const tabbar = document.getElementById('tabbar');

const SPACING = 18;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let order = [];
let flipped = new Set();
let lastSignature = '';
let cardHeight = 0;
let currentIndex = 0;
let dealing = false;
let frame = 0;

function shuffled(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function deck() {
  const byId = new Map(getLiveWords().map((word) => [word.id, word]));
  return order.map((id) => byId.get(id)).filter(Boolean);
}

/** Keeps the order; new words go in at random, gone ones drop out. */
function syncOrder() {
  const ids = getLiveWords().map((word) => word.id);
  if (!order.length) {
    order = shuffled(ids);
    return;
  }
  const present = new Set(ids);
  order = order.filter((id) => present.has(id));
  const known = new Set(order);
  ids.forEach((id) => {
    if (known.has(id)) return;
    order.splice(Math.floor(Math.random() * (order.length + 1)), 0, id);
  });
}

/* --- Building -------------------------------------------------------------- */

function block(title, text) {
  const section = document.createElement('section');
  section.className = 'detail-block';
  const heading = document.createElement('h4');
  heading.className = 'detail-block__title';
  heading.textContent = title;
  const body = document.createElement('p');
  body.className = 'detail-block__text';
  body.textContent = text;
  section.append(heading, body);
  return section;
}

function buildCard(word) {
  const slot = document.createElement('article');
  slot.className = 'card-slot';

  const card = document.createElement('div');
  card.className = 'flashcard';
  card.dataset.id = word.id;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '-1');

  const front = document.createElement('div');
  front.className = 'flashcard__face flashcard__front';
  const heading = document.createElement('h2');
  heading.className = 'flashcard__word';
  heading.dataset.color = word.color || DEFAULT_COLOR;
  heading.textContent = word.word;
  front.append(heading, wordLinks(word));

  const back = document.createElement('div');
  back.className = 'flashcard__face flashcard__back';
  const scroll = document.createElement('div');
  scroll.className = 'flashcard__scroll';
  const content = document.createElement('div');
  content.className = 'flashcard__content';

  if (word.pos) {
    const pos = document.createElement('p');
    pos.className = 'pos-badge';
    pos.textContent = word.pos;
    content.appendChild(pos);
  }
  const title = document.createElement('h3');
  title.className = 'flashcard__title';
  title.dataset.color = word.color || DEFAULT_COLOR;
  title.textContent = word.word;
  content.appendChild(title);
  if (word.definition) content.appendChild(block('Definition', word.definition));
  if (word.note) content.appendChild(block('Note', word.note));
  if (!word.definition && !word.note) {
    const nothing = document.createElement('p');
    nothing.className = 'flashcard__empty';
    nothing.textContent = 'No definition yet.';
    content.appendChild(nothing);
  }
  scroll.appendChild(content);
  back.append(scroll, wordLinks(word));

  card.append(front, back);
  paintSide(card, flipped.has(word.id));
  slot.appendChild(card);
  return slot;
}

function paintSide(card, showBack) {
  card.classList.toggle('is-flipped', showBack);
  card.setAttribute('aria-label', showBack ? 'Showing the answer. Tap to show the word.' : 'Tap to show the answer.');
  const [front, back] = card.querySelectorAll('.flashcard__face');
  front.setAttribute('aria-hidden', showBack ? 'true' : 'false');
  back.setAttribute('aria-hidden', showBack ? 'false' : 'true');
  front.querySelectorAll('a').forEach((link) => { link.tabIndex = showBack ? -1 : 0; });
  back.querySelectorAll('a').forEach((link) => { link.tabIndex = showBack ? 0 : -1; });
}

/* --- Geometry -------------------------------------------------------------- */

/**
 * Card height and the margins that centre one card, lifted a little: the
 * tab bar weighs more than the light title, so a card at the true middle
 * reads as low.
 */
function layout() {
  const height = deckElement.clientHeight;
  if (!height) return;
  // The deck runs under the floating tab bar; the cards are sized to what
  // is left in view, as SwiftUI sizes them to the safe area.
  const deckBox = deckElement.getBoundingClientRect();
  const barBox = tabbar.getBoundingClientRect();
  let insetTop = 0;
  let insetBottom = 0;
  if (barBox.height) {
    if (barBox.top > deckBox.top + deckBox.height / 2) insetBottom = Math.max(0, deckBox.bottom - barBox.top);
    else insetTop = Math.max(0, barBox.bottom - deckBox.top);
  }
  const viewport = height - insetTop - insetBottom;
  const wide = isWide();
  cardHeight = Math.min(Math.max(viewport * 0.84, 320), wide ? 720 : 640);
  const margin = Math.max(0, (viewport - cardHeight) / 2);
  const lift = Math.min(margin * 0.6, 22);
  const top = insetTop + Math.max(8, margin - lift);

  deckElement.style.setProperty('--card-h', cardHeight + 'px');
  deckElement.style.setProperty('--card-max', wide ? '640px' : 'none');
  deckElement.style.paddingTop = top + 'px';
  deckElement.style.paddingBottom = (height - top - cardHeight) + 'px';
  deckElement.style.scrollPaddingTop = top + 'px';
  paintDepth();
}

function step() {
  return cardHeight + SPACING;
}

function indexAt(scrollTop) {
  const count = deckElement.childElementCount;
  if (!count || !cardHeight) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(scrollTop / step())));
}

/** The further a card is from the middle, the more it blurs, shrinks and fades. */
function paintDepth() {
  frame = 0;
  const slots = deckElement.children;
  if (!slots.length || !cardHeight) return;

  const position = deckElement.scrollTop / step();
  const from = Math.max(0, Math.floor(position) - 2);
  const to = Math.min(slots.length - 1, Math.ceil(position) + 2);

  for (let i = from; i <= to; i++) {
    const distance = Math.min(1, Math.abs(i - position));
    const slot = slots[i];
    slot.style.filter = distance > 0.01 ? 'blur(' + (distance * 12).toFixed(1) + 'px)' : 'none';
    slot.style.transform = 'scale(' + (1 - distance * 0.06).toFixed(4) + ')';
    slot.style.opacity = (1 - distance * 0.4).toFixed(3);
  }

  const index = indexAt(deckElement.scrollTop);
  if (index !== currentIndex) {
    currentIndex = index;
    paintCount();
    turnBackOthers();
  }
}

function schedulePaint() {
  if (!frame) frame = requestAnimationFrame(paintDepth);
}

function paintCount() {
  const total = deckElement.childElementCount;
  const text = total ? (currentIndex + 1) + ' of ' + total : '';
  countElement.textContent = text;
  cornerCount.textContent = text;
}

/** A card left turned over goes back face up once it scrolls away. */
function turnBackOthers() {
  const current = deckElement.children[currentIndex];
  const keep = current && current.querySelector('.flashcard').dataset.id;
  deckElement.querySelectorAll('.flashcard.is-flipped').forEach((card) => {
    if (card.dataset.id === keep) return;
    flipped.delete(card.dataset.id);
    paintSide(card, false);
  });
}

/* --- Rendering ------------------------------------------------------------- */

function signatureOf(words) {
  return words.map((word) => [word.id, word.word, word.pos, word.definition, word.note, word.color].join('\t')).join('\n');
}

export function renderCards() {
  syncOrder();
  const words = deck();
  emptyElement.hidden = words.length !== 0;
  deckElement.hidden = words.length === 0;

  const signature = signatureOf(words);
  if (signature !== lastSignature) {
    lastSignature = signature;
    const keepTop = deckElement.scrollTop;
    const fragment = document.createDocumentFragment();
    words.forEach((word) => fragment.appendChild(buildCard(word)));
    deckElement.replaceChildren(fragment);
    deckElement.scrollTop = keepTop;
  }

  if (!screen.hidden) layout();
  currentIndex = indexAt(deckElement.scrollTop);
  paintCount();
}

function flip(card) {
  const id = card.dataset.id;
  const showBack = !flipped.has(id);
  if (showBack) flipped.add(id);
  else flipped.delete(id);
  paintSide(card, showBack);
}

function scrollToIndex(index) {
  deckElement.scrollTo({ top: index * step(), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * The old deck fades out and the new one fades in, as a page reloads. The
 * spinner turns for a moment first so the deal is felt.
 */
export async function reshuffle() {
  if (dealing || !getLiveWords().length) return;
  dealing = true;
  spinner.hidden = false;
  await wait(600);
  deckElement.classList.remove('is-dealt');
  deckElement.classList.add('is-reshuffling');
  await wait(170);
  order = shuffled(getLiveWords().map((word) => word.id));
  flipped = new Set();
  lastSignature = '';
  renderCards();
  deckElement.scrollTop = 0;
  paintDepth();
  await wait(30);
  deckElement.classList.add('is-dealt');
  deckElement.classList.remove('is-reshuffling');
  spinner.hidden = true;
  await wait(300);
  deckElement.classList.remove('is-dealt');
  dealing = false;
}

/** Cards chosen again: back to the first card, or from there a new deck. */
export function reselectCards() {
  if (currentIndex === 0) reshuffle();
  else scrollToIndex(0);
}

/** The Cards tab has come up: it has its size now. */
export function enterCards() {
  renderCards();
  layout();
  deckElement.focus({ preventScroll: true });
}

function isTyping(element) {
  return element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable);
}

function onKey(event) {
  if (screen.hidden || event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector('dialog[open]') || isTyping(document.activeElement)) return;
  if (document.activeElement && document.activeElement.closest('a, button')) return;

  const count = deckElement.childElementCount;
  if (!count) return;

  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    const slot = deckElement.children[currentIndex];
    if (slot) flip(slot.querySelector('.flashcard'));
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    event.preventDefault();
    scrollToIndex(Math.min(count - 1, currentIndex + 1));
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    event.preventDefault();
    scrollToIndex(Math.max(0, currentIndex - 1));
  }
}

export function initCards() {
  deckElement.addEventListener('scroll', schedulePaint, { passive: true });

  deckElement.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    const card = event.target.closest('.flashcard');
    if (card) flip(card);
  });

  document.addEventListener('keydown', onKey);

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { if (!screen.hidden) layout(); }).observe(deckElement);
  } else {
    window.addEventListener('resize', () => { if (!screen.hidden) layout(); });
  }
}
