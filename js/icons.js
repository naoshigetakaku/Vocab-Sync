/**
 * icons.js — the few symbols the app draws, as stroked SVG paths.
 *
 * Shaped after the SF Symbols the native apps use, so a screen reads the
 * same on the web as on the iPhone. Markup asks for one with
 * `<span class="icon" data-icon="name"></span>`; hydrateIcons() fills it in.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const PATHS = {
  xmark: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  archivebox: 'M3.5 4.5h17v4h-17zM5 8.5v10A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-10M10 12.5h4',
  restore: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  trash: 'M4 6.5h16M9 6.5V4h6v2.5M6 6.5l.9 12.2A2 2 0 0 0 8.9 20.5h6.2a2 2 0 0 0 2-1.8L18 6.5M10 10.5v6M14 10.5v6',
  pencil: 'M4.5 19.5l.7-3.6L15.6 5.5a1.8 1.8 0 0 1 2.6 0l.3.3a1.8 1.8 0 0 1 0 2.6L8.1 18.8zM13.8 7.3l2.9 2.9',
  checkmark: 'M5 12.8l4.4 4.4L19 7.4',
  plus: 'M12 5v14M5 12h14',
  sync: 'M19.5 10A7.8 7.8 0 0 0 5.6 7.2L4.5 8.5M4.5 4.5v4h4M4.5 14a7.8 7.8 0 0 0 13.9 2.8l1.1-1.3M19.5 19.5v-4h-4',
  waveform: 'M4 10.5v3M8 7.5v9M12 4.5v15M16 8.5v7M20 11v2',
  book: 'M5 5.5A2.5 2.5 0 0 1 7.5 3H19v14.5H7.5A2.5 2.5 0 0 0 5 20zM5 20a1.5 1.5 0 0 0 1.5 1H19v-3.5M9.8 13.5L12 7.5l2.2 6M10.6 11.6h2.8',
  cards: 'M8.5 4.5h10a1.5 1.5 0 0 1 1.5 1.5v11M5 7.5h10a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 15 20.5H5A1.5 1.5 0 0 1 3.5 19V9A1.5 1.5 0 0 1 5 7.5z',
  shuffle: 'M3.5 7h3.2c1.3 0 2.5.6 3.3 1.7l4 5.6c.8 1.1 2 1.7 3.3 1.7h3.2M3.5 17h3.2c1.3 0 2.5-.6 3.3-1.7M14 9.7c.8-1.1 2-1.7 3.3-1.7h3.2M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5',
  warning: 'M12 4.5L3 19.5h18zM12 10v4.5M12 17.2v.3',
  updown: 'M8.5 9.5L12 6l3.5 3.5M8.5 14.5L12 18l3.5-3.5',
};

export function icon(name, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon__svg' + (className ? ' ' + className : ''));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', PATHS[name] || '');
  svg.appendChild(path);
  return svg;
}

/** Fills every `[data-icon]` placeholder under `root` that is still empty. */
export function hydrateIcons(root) {
  (root || document).querySelectorAll('[data-icon]').forEach((element) => {
    if (element.firstChild) return;
    element.appendChild(icon(element.dataset.icon));
  });
}

/** An icon placeholder, for markup built in script. */
export function iconSpan(name, className) {
  const span = document.createElement('span');
  span.className = 'icon' + (className ? ' ' + className : '');
  span.appendChild(icon(name));
  return span;
}
