/**
 * links.js — the YouGlish link, as a pill: how a word is said, in real
 * videos. The native apps carry this one link and no other.
 */

import { YOUGLISH_BASE, YOUGLISH_LANGUAGE } from './config.js';
import { iconSpan } from './icons.js';

export function youglishUrl(word) {
  return YOUGLISH_BASE + encodeURIComponent(word.word) + '/' + YOUGLISH_LANGUAGE;
}

export function wordLinks(word) {
  const group = document.createElement('div');
  group.className = 'word-links';

  const link = document.createElement('a');
  link.className = 'link-pill';
  link.href = youglishUrl(word);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', 'Hear “' + word.word + '” on YouGlish');
  link.appendChild(iconSpan('waveform'));
  link.appendChild(document.createTextNode('YouGlish'));

  group.appendChild(link);
  return group;
}
