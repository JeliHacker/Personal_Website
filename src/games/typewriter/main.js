import './style.css';
import { makeMachine } from './machine.js';
import { paginate } from './paper.js';
import { makeSound } from './sound.js';

const get = id => document.getElementById(id);
const input = get('manuscript');
const host = get('scene');
const settings = get('settings');
const settingsButton = get('settings-button');
const feedback = get('feedback');
const copy = get('copy');
const exportButton = get('export');
const storageKey = 'typewriter-io-v1';
const defaults = { style: 'cozy', time: true, words: true, sound: true, text: '', elapsed: 0 };
let saved;
try {
  saved = JSON.parse(localStorage.getItem(storageKey));
} catch {
  saved = {};
}
const preferences = { ...defaults, ...saved };
const previousStyles = { midnight: 'ps1', newsprint: 'voxel' };
preferences.style = previousStyles[preferences.style] ?? preferences.style;
const styleOptions = [...document.querySelectorAll('input[name=style]')];
if (!styleOptions.some(option => option.value === preferences.style)) preferences.style = defaults.style;
input.value = typeof preferences.text === 'string' ? preferences.text : '';
input.setSelectionRange(input.value.length, input.value.length);

let machine;
try {
  machine = makeMachine(host);
} catch {
  host.closest('.studio').classList.add('fallback');
  feedback.textContent = '3D is unavailable. You can still write and export.';
}

const playSound = makeSound();
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const wordSegments = new Intl.Segmenter(undefined, { granularity: 'word' });
let elapsed = Number.isFinite(preferences.elapsed) && preferences.elapsed >= 0 ? preferences.elapsed : 0;
let startedAt = null;
let writing = false;
let secondsShown = -1;
let messageTimeout;
let virtualShift = false;
let keyboardStrike = false;
const compactPaper = matchMedia('(max-width: 540px)');

function currentTime() {
  return elapsed + (startedAt === null ? 0 : performance.now() - startedAt);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...preferences, text: input.value, elapsed: currentTime() }));
  } catch {
    // Keep editing and exporting if storage is unavailable or full.
  }
}

function updateTime() {
  const seconds = Math.floor(currentTime() / 1000);
  if (seconds === secondsShown) return;
  secondsShown = seconds;
  const minutes = Math.floor(seconds / 60);
  const clock = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  get('time').textContent = clock;
}

function resumeClock() {
  if (writing && !document.hidden && startedAt === null) startedAt = performance.now();
}

function pauseClock() {
  elapsed = currentTime();
  startedAt = null;
  updateTime();
  save();
}

const pageNav = get('page-nav');
const browseNotice = get('browse-notice');
const previousPage = get('previous-page');
const nextPage = get('next-page');
const pageNumber = get('page-number');
const pageMode = get('page-mode');
const pageShortcuts = get('page-shortcuts');
let browsePosition = null;
let browseCaret;
let caretPlacement;
let paperLayout;
let laidOutText;
let laidOutCompact;
let displayedPage = 1;
let caretLine = 0;
let lastG = 0;

function paint() {
  if (!machine) return;
  const compact = compactPaper.matches;
  if (laidOutText !== input.value || laidOutCompact !== compact) {
    laidOutText = input.value;
    laidOutCompact = compact;
    paperLayout = paginate(laidOutText, graphemes, compact);
    caretPlacement = undefined;
    if (browseCaret) browseCaret = { offset: browseCaret.offset };
  }

  const browsing = browsePosition !== null;
  const preferredLine = caretPlacement?.offset === input.selectionStart ? caretPlacement.line : undefined;
  const cursor = browseCaret?.offset ?? input.selectionStart;
  displayedPage = paperLayout.pageAt(browsePosition ?? cursor, browsing ? browseCaret?.line : preferredLine);
  const print = paperLayout.layout(cursor, browsing ? cursor : input.selectionEnd, displayedPage,
    browsing ? browseCaret?.line : preferredLine);
  caretLine = print.caretLine;
  machine.paint(print, Boolean(browseCaret) || (!browsing && document.activeElement === input));
  pageNav.hidden = paperLayout.pages === 1 && !browsing;
  previousPage.disabled = displayedPage === 1;
  nextPage.disabled = displayedPage === paperLayout.pages;
  const label = `Page ${displayedPage} of ${paperLayout.pages}`;
  if (pageNumber.textContent !== label) pageNumber.textContent = label;
  if (pageNav.dataset.mode !== (browsing ? 'browse' : 'write')) {
    browseNotice.hidden = !browsing;
    pageNav.dataset.mode = browsing ? 'browse' : 'write';
    pageMode.firstChild.textContent = browsing ? 'Edit page ' : 'Browse ';
    pageMode.querySelector('kbd').textContent = browsing ? 'i' : 'Esc';
    pageMode.title = browsing ? 'Edit this page (i)' : 'Browse pages (Esc)';
    pageShortcuts.hidden = !browsing;
  }
}

function browsePage(page) {
  if (!paperLayout) return;
  const target = Math.min(paperLayout.pages, Math.max(1, page));
  browsePosition = paperLayout.startOf(target);
  browseCaret = undefined;
  lastG = 0;
  if (document.activeElement === input) input.blur();
  paint();
}

function editPage(placement = browseCaret) {
  if (!placement && browsePosition !== null
    && paperLayout.pageAt(input.selectionStart, caretPlacement?.line) !== displayedPage) {
    placement = { offset: paperLayout.startOf(displayedPage) };
  }
  browsePosition = null;
  browseCaret = undefined;
  lastG = 0;
  if (placement) {
    caretPlacement = placement;
    input.setSelectionRange(placement.offset, placement.offset);
  }
  focusPaper();
  paint();
}

function wordMotion(position, next) {
  const segments = wordSegments.segment(input.value);
  let index = next ? position : position - 1;
  while (index >= 0 && index < input.value.length) {
    const { index: start, segment, isWordLike } = segments.containing(index);
    if (isWordLike && (!next || start > position)) return start;
    index = next ? start + segment.length : start - 1;
  }
  return next ? input.value.length : 0;
}

function moveBrowseCaret(key) {
  const current = browseCaret ?? (paperLayout.pageAt(input.selectionStart, caretPlacement?.line) === displayedPage
    ? { offset: input.selectionStart, line: caretPlacement?.line }
    : { offset: paperLayout.startOf(displayedPage) });
  browseCaret = key === '0' || key === '$'
    ? paperLayout.lineEdge(current.offset, current.line, key === '$')
    : { offset: wordMotion(current.offset, key === 'w') };
  browsePosition = browseCaret.offset;
  lastG = 0;
  paint();
}

const zoomLevels = [85, 100, 115, 130, 145, 160];
let zoomIndex = 1;
const zoomControls = get('zoom-controls');
const zoomOut = get('zoom-out');
const zoomReset = get('zoom-reset');
const zoomIn = get('zoom-in');

function setZoom(index) {
  zoomIndex = Math.min(zoomLevels.length - 1, Math.max(0, index));
  const level = zoomLevels[zoomIndex];
  machine?.setZoom(level / 100);
  zoomReset.textContent = `${level}%`;
  zoomReset.setAttribute('aria-label', `Reset zoom, currently ${level}%`);
  zoomOut.disabled = zoomIndex === 0;
  zoomIn.disabled = zoomIndex === zoomLevels.length - 1;
}

zoomControls.hidden = !machine;
zoomControls.addEventListener('mousedown', event => {
  if (document.activeElement === input) event.preventDefault();
});
zoomOut.addEventListener('click', () => setZoom(zoomIndex - 1));
zoomReset.addEventListener('click', () => setZoom(1));
zoomIn.addEventListener('click', () => setZoom(zoomIndex + 1));

previousPage.addEventListener('click', () => browsePage(displayedPage - 1));
nextPage.addEventListener('click', () => browsePage(displayedPage + 1));
pageMode.addEventListener('click', () => {
  if (browsePosition === null) browsePage(displayedPage);
  else editPage();
});

function updateDocument() {
  let words = 0;
  for (const segment of wordSegments.segment(input.value)) {
    if (segment.isWordLike) words++;
  }
  get('words').textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  copy.disabled = exportButton.disabled = !input.value;
  paint();
}

function focusPaper() {
  input.focus({ preventScroll: true });
}

function strike(code, character) {
  machine?.strike(code, character);
  if (preferences.sound) playSound(code);
}

function typed(advanceCarriage = false) {
  const previousLine = caretLine;
  browsePosition = null;
  browseCaret = undefined;
  caretPlacement = undefined;
  writing = true;
  resumeClock();
  updateDocument();
  if (advanceCarriage && caretLine > previousLine) {
    machine?.returnCarriage();
    if (preferences.sound) playSound('CarriageReturn');
  }
  save();
}

function typeVirtual(key) {
  editPage();
  strike(key.code);
  if (key.code.startsWith('Shift')) {
    virtualShift = !virtualShift;
    return;
  }

  const { selectionStart: start, selectionEnd: end, value } = input;
  if (key.code === 'Backspace') {
    let from = start;
    if (start === end && start > 0) from = graphemes.segment(value).containing(start - 1).index;
    if (from === end) return;
    input.setRangeText('', from, end, 'end');
  } else {
    let character = key.label;
    if (key.code === 'Enter') character = '\n';
    else if (key.code === 'Space') character = ' ';
    else if (key.code.startsWith('Key')) character = virtualShift ? character : character.toLowerCase();
    else if (virtualShift && key.upper) character = key.upper;
    input.setRangeText(character, start, end, 'end');
  }
  virtualShift = false;
  typed(key.code !== 'Backspace');
}

function setSettings(open, returnFocus = false) {
  settings.hidden = !open;
  settingsButton.setAttribute('aria-expanded', String(open));
  if (!open && returnFocus) settingsButton.focus();
}

settingsButton.addEventListener('click', () => setSettings(settings.hidden));
document.addEventListener('pointerdown', event => {
  if (!settings.hidden && !settings.contains(event.target) && !settingsButton.contains(event.target)) setSettings(false);
});
styleOptions.forEach(option => {
  option.checked = option.value === preferences.style;
  option.addEventListener('change', () => {
    preferences.style = option.value;
    document.body.dataset.style = option.value;
    machine?.theme(option.value);
    save();
  });
});
document.body.dataset.style = preferences.style;
if (preferences.style !== 'cozy') machine?.theme(preferences.style);
for (const [control, name, stat] of [['show-time', 'time', 'time-stat'], ['show-words', 'words', 'words-stat'], ['sound', 'sound']]) {
  const checkbox = get(control);
  const sync = () => {
    if (stat) get(stat).hidden = !preferences[name];
  };
  checkbox.checked = preferences[name];
  sync();
  checkbox.addEventListener('change', () => {
    preferences[name] = checkbox.checked;
    sync();
    save();
  });
}

host.addEventListener('pointermove', event => {
  const key = machine?.hit(event);
  host.style.cursor = key?.code ? 'pointer' : key?.paper ? 'text' : '';
});
function useMachineAt(event) {
  const key = machine.hit(event);
  if (key?.paper && (event.altKey || event.pointerType === 'touch')) {
    editPage(paperLayout.positionAt(displayedPage, key.row, key.column));
  } else if (!event.altKey) {
    if (key?.code) typeVirtual(key);
    else editPage();
  }
}

let swipeStart;
host.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !machine) return;
  if (event.pointerType === 'touch') {
    swipeStart = event.isPrimary ? { x: event.clientX, y: event.clientY } : null;
    return;
  }
  event.preventDefault();
  useMachineAt(event);
});
host.addEventListener('pointerup', event => {
  if (event.pointerType !== 'touch' || !swipeStart) return;
  const horizontal = swipeStart.x - event.clientX;
  const vertical = swipeStart.y - event.clientY;
  swipeStart = null;
  const delta = Math.abs(horizontal) > Math.abs(vertical) ? horizontal : vertical;
  if (Math.abs(delta) >= 45) {
    if (paperLayout?.pages > 1) browsePage(displayedPage + Math.sign(delta));
  } else if (Math.abs(delta) < 12) {
    useMachineAt(event);
  }
});
host.addEventListener('pointercancel', () => { swipeStart = null; });

let wheelDelta = 0;
let lastWheel = -Infinity;
let turnedByWheel = false;
host.addEventListener('wheel', event => {
  if (!paperLayout || paperLayout.pages === 1 || event.ctrlKey || event.metaKey) return;
  const direction = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (!direction) return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastWheel > 160 || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
    wheelDelta = 0;
    turnedByWheel = false;
  }
  lastWheel = now;
  if (turnedByWheel) return;
  wheelDelta += direction * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 48);
  if (Math.abs(wheelDelta) < 44) return;
  const target = displayedPage + Math.sign(wheelDelta);
  if (target >= 1 && target <= paperLayout.pages) browsePage(target);
  turnedByWheel = true;
}, { passive: false });

const pageSteps = {
  ArrowLeft: -1, ArrowUp: -1, PageUp: -1, h: -1, k: -1,
  ArrowRight: 1, ArrowDown: 1, PageDown: 1, l: 1, j: 1,
};

document.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape' && !settings.hidden) {
    setSettings(false, true);
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const otherControl = event.target !== input
    && event.target.closest?.('button, a, input, select, textarea, [contenteditable]')
    && !pageNav.contains(event.target)
    && !zoomControls.contains(event.target);
  if (machine && settings.hidden && !otherControl && event.key === 'Escape') {
    event.preventDefault();
    if (browsePosition === null) browsePage(displayedPage);
    return;
  }
  if (machine && settings.hidden && !otherControl && browsePosition !== null) {
    const step = pageSteps[event.key];
    if (step) browsePage(displayedPage + step);
    else if (event.key === 'i') editPage();
    else if (['w', 'b', '0', '$'].includes(event.key)) moveBrowseCaret(event.key);
    else if (['+', '=', '-'].includes(event.key)) {
      lastG = 0;
      setZoom(zoomIndex + (event.key === '-' ? -1 : 1));
    } else if (event.key === 'G' || event.key === 'End') browsePage(paperLayout.pages);
    else if (event.key === 'Home') browsePage(1);
    else if (event.key === 'g') {
      const now = performance.now();
      if (!event.repeat && lastG && now - lastG < 850) browsePage(1);
      else if (!event.repeat) lastG = now;
    } else {
      lastG = 0;
      if (event.key === 'Tab' || (event.target.closest?.('button') && ['Enter', ' '].includes(event.key))) return;
    }
    event.preventDefault();
    return;
  }
  if (machine && settings.hidden && !otherControl && paperLayout.pages > 1 && ['PageUp', 'PageDown'].includes(event.key)) {
    event.preventDefault();
    browsePage(displayedPage + pageSteps[event.key]);
    return;
  }
  const typingKey = Array.from(event.key).length === 1 || ['Enter', 'Backspace', 'Delete'].includes(event.key);
  if (event.target === input && !typingKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
    caretPlacement = undefined;
  }
  if (event.target !== input && !event.target.closest?.('button, a, input, select, textarea, [contenteditable]') && typingKey) {
    focusPaper();
  }
  if (document.activeElement === input && (typingKey || event.key === 'Shift')) {
    const code = event.key === 'Enter' ? 'Enter' : event.key === ' ' ? 'Space' : event.code;
    strike(code, Array.from(event.key).length === 1 ? event.key : undefined);
    keyboardStrike = typingKey;
    setTimeout(() => { keyboardStrike = false; }, 0);
  }
});
input.addEventListener('input', event => {
  if (event.isComposing) { paint(); return; }
  if (!keyboardStrike) {
    if (event.inputType === 'insertLineBreak') strike('Enter');
    else if (event.inputType === 'deleteContentBackward') strike('Backspace');
    else if (event.inputType === 'insertText') strike(event.data === ' ' ? 'Space' : '', event.data);
  }
  keyboardStrike = false;
  typed(['insertText', 'insertLineBreak', 'insertParagraph'].includes(event.inputType));
});
input.addEventListener('compositionend', () => typed());
input.addEventListener('focus', () => {
  browsePosition = null;
  browseCaret = undefined;
  paint();
});
input.addEventListener('blur', paint);
input.addEventListener('select', paint);
compactPaper.addEventListener('change', paint);
document.addEventListener('selectionchange', () => {
  if (document.activeElement === input) paint();
});

function announce(message) {
  clearTimeout(messageTimeout);
  feedback.textContent = message;
  messageTimeout = setTimeout(() => { feedback.textContent = ''; }, 3200);
}

copy.addEventListener('click', async () => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(input.value);
    } else if (!copyFromPaper()) {
      throw new Error('Clipboard unavailable');
    }
    announce('Copied to clipboard');
  } catch {
    announce(copyFromPaper() ? 'Copied to clipboard' : 'Copy unavailable. Your text is selected.');
  }
});

function copyFromPaper() {
  const start = input.selectionStart;
  const end = input.selectionEnd;
  const previousBrowsePosition = browsePosition;
  const previousBrowseCaret = browseCaret;
  focusPaper();
  input.select();
  const copied = document.execCommand('copy');
  if (copied) {
    input.setSelectionRange(start, end);
    browsePosition = previousBrowsePosition;
    browseCaret = previousBrowseCaret;
    copy.focus();
  }
  return copied;
}

exportButton.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([input.value], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'typewriter.txt';
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Downloaded typewriter.txt');
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseClock();
  else resumeClock();
});
window.addEventListener('pagehide', pauseClock);
window.addEventListener('pageshow', resumeClock);
window.setInterval(updateTime, 200);
window.setInterval(() => { if (startedAt !== null) save(); }, 5000);
for (const stat of [get('time'), get('words')]) stat.setAttribute('aria-live', 'off');
updateTime();
updateDocument();
document.fonts.load('48px "Space Mono"').then(paint);
