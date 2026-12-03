const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('🧪 Starting Test Suite: F Key Toggle Fullscreen...\n');

// Test 1: Help documentation in index.html
console.log('Test 1: Verify Help shortcut row in index.html');
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('<kbd>F</kbd>'), 'index.html Help must mention <kbd>F</kbd>');
assert(indexHtml.includes('Toggle fullscreen.'), 'index.html Help must describe Toggle fullscreen.');
console.log('  ✓ Help shortcut row verified!\n');

// Mock DOM & Fullscreen API
class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.children = [];
    this.parentElement = null;
    this.style = {};
    this.dataset = {};
    this.textContent = '';
    this.value = '';
    this.checked = false;
    this.options = [];
    this.selectedIndex = 0;
    this._innerHTML = '';
    this.listeners = {};
    this.attrs = {};
    this.classList = {
      _classes: new Set(['hidden']),
      add: (c) => this.classList._classes.add(c),
      remove: (c) => this.classList._classes.delete(c),
      contains: (c) => this.classList._classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this.classList._classes.has(c)) this.classList._classes.delete(c);
          else this.classList._classes.add(c);
        } else if (force) {
          this.classList._classes.add(c);
        } else {
          this.classList._classes.delete(c);
        }
      }
    };
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = val;
    this.textContent = typeof val === 'string' ? val.replace(/<[^>]+>/g, '') : '';
    this.children = [];
  }
  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    if (this.tagName === 'SELECT' && child.tagName === 'OPTION') this.options.push(child);
    return child;
  }
  insertBefore(newChild, refChild) {
    newChild.parentElement = this;
    const idx = this.children.indexOf(refChild);
    if (idx === -1) this.children.push(newChild);
    else this.children.splice(idx, 0, newChild);
    return newChild;
  }
  remove() {}
  closest() { return null; }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }
  dispatchEvent(event) {
    (this.listeners[event.type] || []).forEach(fn => fn(event));
  }
  setAttribute(k, v) { this.attrs[k] = v; this[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  click() { this.dispatchEvent({ type: 'click', target: this, preventDefault: () => {}, stopPropagation: () => {} }); }
  focus() {}
  select() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

const elements = new Map();
const getOrCreateElem = (id, tag = 'div') => {
  if (!elements.has(id)) elements.set(id, new MockElement(tag, id));
  return elements.get(id);
};

let requestCalls = 0;
let exitCalls = 0;
let flaggedClicks = 0;
let searchFocusCount = 0;
let keyboardLockCalls = [];
let keyboardUnlockCalls = 0;
let editInputBlurCalls = 0;

const btnFlagged = getOrCreateElem('btn-flagged', 'button');
btnFlagged.addEventListener('click', () => { flaggedClicks++; });

const searchInput = getOrCreateElem('global-search-input', 'input');
searchInput.focus = () => { searchFocusCount++; };

const modalEditWord = getOrCreateElem('modal-edit-word', 'div');
modalEditWord.className = 'modal';
const editWordJp = getOrCreateElem('edit-word-japanese', 'input');
editWordJp.closest = (sel) => (sel === '.modal' ? modalEditWord : null);
editWordJp.blur = () => { editInputBlurCalls++; doc.activeElement = doc.body; };

const docEl = new MockElement('html');
docEl.requestFullscreen = () => {
  requestCalls++;
  doc.fullscreenElement = docEl;
  doc.dispatchEvent({ type: 'fullscreenchange' });
  return Promise.resolve();
};

const docListeners = {};
const doc = {
  fullscreenElement: null,
  activeElement: null,
  exitFullscreen: () => {
    exitCalls++;
    doc.fullscreenElement = null;
    doc.dispatchEvent({ type: 'fullscreenchange' });
    return Promise.resolve();
  },
  getElementById: (id) => (id === 'category-hover-context-popover' ? null : getOrCreateElem(id)),
  querySelector: (sel) => sel.startsWith('#') ? getOrCreateElem(sel.substring(1)) : new MockElement('div'),
  querySelectorAll: (sel) => (sel === '.modal' ? [modalEditWord] : []),
  createElement: (tag) => new MockElement(tag),
  addEventListener: (evt, fn) => {
    if (!docListeners[evt]) docListeners[evt] = [];
    docListeners[evt].push(fn);
  },
  dispatchEvent: (evt) => (docListeners[evt.type] || []).forEach(fn => fn(evt)),
  documentElement: docEl,
  body: new MockElement('body')
};
doc.activeElement = doc.body;

const win = {
  document: doc,
  localStorage: {
    store: {},
    getItem(k) { return this.store[k] !== undefined ? this.store[k] : null; },
    setItem(k, v) { this.store[k] = String(v); },
    removeItem(k) { delete this.store[k]; },
    clear() { this.store = {}; }
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  speechSynthesis: { speak: () => {}, cancel: () => {}, getVoices: () => [] },
  SpeechSynthesisUtterance: function() {},
  location: { search: '', hash: '', href: 'file:///c:/Custom%20Documents/japanese-n5-vocab/index.html', pathname: '/index.html' },
  history: { pushState: () => {}, replaceState: () => {} },
  navigator: {
    userAgent: 'test',
    clipboard: { writeText: () => Promise.resolve() },
    keyboard: {
      lock: (keys) => { keyboardLockCalls.push(Array.from(keys)); return Promise.resolve(); },
      unlock: () => { keyboardUnlockCalls++; }
    }
  },
  console,
  setTimeout: (fn) => setTimeout(fn, 0),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: () => {},
  clearInterval: () => {}
};

const ctx = vm.createContext({
  window: win,
  document: doc,
  localStorage: win.localStorage,
  navigator: win.navigator,
  console,
  setTimeout: win.setTimeout,
  clearTimeout: win.clearTimeout,
  setInterval: win.setInterval,
  clearInterval: win.clearInterval,
  SpeechSynthesisUtterance: win.SpeechSynthesisUtterance,
  URL
});

const scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });

const fireKey = (key, opts = {}) => {
  let prevented = false;
  doc.dispatchEvent({
    type: 'keydown',
    key,
    ctrlKey: Boolean(opts.ctrlKey),
    altKey: Boolean(opts.altKey),
    metaKey: Boolean(opts.metaKey),
    shiftKey: Boolean(opts.shiftKey),
    target: opts.target || doc.body,
    preventDefault: () => { prevented = true; }
  });
  return prevented;
};

// Test 2: Pressing 'f' enters fullscreen, pressing 'f' again exits fullscreen
console.log("Test 2: 'f' / 'F' toggles fullscreen ON and OFF");
assert.strictEqual(doc.fullscreenElement, null, 'Starts out of fullscreen');
let prevented = fireKey('f');
assert.strictEqual(prevented, true, "Pressing 'f' calls preventDefault()");
assert.strictEqual(requestCalls, 1, "First 'f' calls requestFullscreen()");
assert.strictEqual(doc.fullscreenElement, docEl, 'Now in fullscreen');
assert.strictEqual(flaggedClicks, 0, "Pressing 'f' must NOT open Flagged modal");

prevented = fireKey('F');
assert.strictEqual(prevented, true, "Pressing 'F' calls preventDefault()");
assert.strictEqual(exitCalls, 1, "Second 'F' calls exitFullscreen()");
assert.strictEqual(doc.fullscreenElement, null, 'Now exited fullscreen');
console.log('  ✓ Toggling fullscreen ON and OFF verified!\n');

// Test 3: Typing 'f' inside input/textarea must NOT toggle fullscreen
console.log("Test 3: Typing 'f' inside input or textarea bypasses fullscreen toggle");
const inputTarget = new MockElement('input', 'some-input');
const textareaTarget = new MockElement('textarea', 'some-textarea');
fireKey('f', { target: inputTarget });
fireKey('f', { target: textareaTarget });
assert.strictEqual(requestCalls, 1, 'Fullscreen must NOT trigger when typing inside inputs/textareas');
console.log('  ✓ Input focus guard verified!\n');

// Test 4: Shift+F still focuses search, Ctrl+F does not trigger fullscreen
console.log('Test 4: Shift+F focuses global search & Ctrl+F is ignored');
fireKey('F', { shiftKey: true });
assert.strictEqual(searchFocusCount, 1, 'Shift+F must still focus global search');
assert.strictEqual(requestCalls, 1, 'Shift+F must NOT trigger fullscreen');

fireKey('f', { ctrlKey: true });
assert.strictEqual(requestCalls, 1, 'Ctrl+F must NOT trigger fullscreen');
console.log('  ✓ Shift+F and Ctrl+F preserved cleanly!\n');

// Test 5: Pressing Esc in Word Edit Modal while in fullscreen closes ONLY the edit modal
(async () => {
  console.log('Test 5: Esc in #modal-edit-word during fullscreen closes modal without exiting fullscreen');
  await Promise.resolve();
  keyboardLockCalls = [];
  keyboardUnlockCalls = 0;

  // Enter fullscreen with F
  fireKey('f');
  await Promise.resolve();
  assert.strictEqual(doc.fullscreenElement, docEl, 'Should be in fullscreen');
  assert.strictEqual(keyboardLockCalls.length, 0, 'Escape should not be locked when no modal is open');

  // Open Word Edit Modal while in fullscreen
  ctx.openModal('modal-edit-word');
  doc.activeElement = editWordJp;
  assert.strictEqual(modalEditWord.classList.contains('hidden'), false, 'Edit modal is visible');
  assert.deepStrictEqual(keyboardLockCalls, [['Escape']], 'Opening edit modal in fullscreen locks Escape key');

  // Press Escape inside editModal (as if focused on #edit-word-japanese)
  let modalEscPrevented = false;
  let modalEscStopped = false;
  modalEditWord.dispatchEvent({
    type: 'keydown',
    key: 'Escape',
    target: editWordJp,
    preventDefault: () => { modalEscPrevented = true; },
    stopPropagation: () => { modalEscStopped = true; }
  });

  assert.strictEqual(modalEscPrevented, true, 'editModal Escape handler prevents default');
  assert.strictEqual(modalEscStopped, true, 'editModal Escape handler stops propagation');
  assert.strictEqual(modalEditWord.classList.contains('hidden'), true, 'Edit modal closes on Escape');
  assert.strictEqual(getOrCreateElem('modal-backdrop').classList.contains('hidden'), true, 'Modal backdrop closes on Escape');
  assert.strictEqual(doc.fullscreenElement, docEl, 'Fullscreen must remain active after closing edit modal with Escape');
  assert.strictEqual(exitCalls, 1, 'exitFullscreen() must NOT be called when closing edit modal');
  assert.strictEqual(editInputBlurCalls, 1, 'Focused input inside closed modal should be blurred');

  // Wait for deferred unlock timer
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.strictEqual(keyboardUnlockCalls > 0, true, 'Escape lock releases after modal finishes closing');

  // Re-open edit modal and close via document fallback Escape listener
  ctx.openModal('modal-edit-word');
  assert.strictEqual(keyboardLockCalls.length, 2, 'Re-opening edit modal in fullscreen re-locks Escape');
  const docEscPrevented = fireKey('Escape');
  assert.strictEqual(docEscPrevented, true, 'Document Escape handler prevents default when modal is open');
  assert.strictEqual(modalEditWord.classList.contains('hidden'), true, 'Edit modal closes via document Escape handler');
  assert.strictEqual(doc.fullscreenElement, docEl, 'Fullscreen still active');
  assert.strictEqual(exitCalls, 1, 'exitFullscreen() still NOT called');

  // Wait for deferred unlock, then verify F exits fullscreen while unlocked cleanly
  await new Promise(resolve => setTimeout(resolve, 20));
  fireKey('f');
  await Promise.resolve();
  assert.strictEqual(doc.fullscreenElement, null, 'Pressing F after closing edit modal still exits fullscreen cleanly');
  assert.strictEqual(exitCalls, 2, 'exitFullscreen() called when user presses F');

  console.log('  ✓ Fullscreen preserved and Escape lock/unlock verified!\n');
  console.log('🎉 ALL TESTS PASSED! F Key Toggle Fullscreen + Edit Modal Esc verified 100%!');
})();
