/**
 * scroll-lock.js — freeze the screen behind an open dialog.
 *
 * iOS lets a scroll gesture leak through a modal to whatever scrolls behind
 * it. Locking the visible screen's scroller for as long as anything modal is
 * open stops that. Nested dialogs share one lock through a depth count.
 */

let depth = 0;
let locked = [];

function scrollers() {
  return Array.from(document.querySelectorAll('.screen:not([hidden]) .scroller, .screen:not([hidden]) .cards'));
}

export function lock() {
  depth += 1;
  if (depth > 1) return;
  locked = scrollers().map((element) => ({ element, top: element.scrollTop }));
  locked.forEach(({ element }) => element.classList.add('is-locked'));
}

export function unlock() {
  if (depth === 0) return;
  depth -= 1;
  if (depth > 0) return;
  locked.forEach(({ element, top }) => {
    element.classList.remove('is-locked');
    element.scrollTop = top;
  });
  locked = [];
}
