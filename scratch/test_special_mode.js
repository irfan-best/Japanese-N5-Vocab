const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('🧪 Starting Test Suite: Special Mode (5-per-row Romaji + English Paired Rows)...\n');

// Test 1: Verify HTML checkbox and label in index.html
console.log('Test 1: Verify #chk-special-mode in index.html Settings modal');
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('id="chk-special-mode"'), 'index.html must define #chk-special-mode');
assert(indexHtml.includes('<span>Special</span>'), 'index.html must label checkbox Special');
console.log('  ✓ Settings checkbox HTML verified!\n');

// Test 2: Verify CSS rules in style.css
console.log('Test 2: Verify Special Mode CSS rules in style.css');
const styleCss = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
assert(styleCss.includes('.vocab-grid.special-mode'), 'style.css must define .vocab-grid.special-mode');
assert(styleCss.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'), 'Special mode grid must enforce 5 columns');
assert(styleCss.includes('.vocab-grid.special-mode .special-row-start'), 'style.css must define .special-row-start');
assert(styleCss.includes('grid-column-start: 1'), '.special-row-start must start at column 1');
assert(styleCss.includes('.vocab-card.special-card'), 'style.css must define .vocab-card.special-card');
assert(styleCss.includes('justify-content: flex-start'), '.special-card must align content to top');
assert(styleCss.includes('min-height: 165px'), '.special-card must match 4-line box height');
console.log('  ✓ CSS layout rules verified!\n');

// Mock DOM environment
class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this._className = '';
    this.children = [];
    this.parentElement = null;
    this.style = { setProperty: () => {} };
    this.dataset = {};
    this.textContent = '';
    this.value = '';
    this.checked = false;
    this.options = [];
    this.selectedIndex = 0;
    this._innerHTML = '';
    this.listeners = {};
    this.attrs = {};
    this._classes = new Set();
    this.classList = {
      add: (...cs) => cs.forEach(c => this._classes.add(c)),
      remove: (...cs) => cs.forEach(c => this._classes.delete(c)),
      contains: (c) => this._classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this._classes.has(c)) this._classes.delete(c);
          else this._classes.add(c);
        } else if (force) {
          this._classes.add(c);
        } else {
          this._classes.delete(c);
        }
      }
    };
  }
  get className() {
    return Array.from(this._classes).join(' ');
  }
  set className(val) {
    this._className = val || '';
    this._classes = new Set(String(val || '').split(/\s+/).filter(Boolean));
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = val;
    if (val === '') this.children = [];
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
  setAttribute(k, v) { this.attrs[k] = String(v); this[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  focus() {}
  select() {}
  blur() {}
  scrollIntoView() {}
  querySelector(sel) {
    if (sel.startsWith('#')) return getOrCreateElem(sel.substring(1));
    return new MockElement('div');
  }
  querySelectorAll() { return []; }
}

const elements = new Map();
const getOrCreateElem = (id, tag = 'div') => {
  if (!elements.has(id)) elements.set(id, new MockElement(tag, id));
  return elements.get(id);
};

const docListeners = {};
const doc = {
  fullscreenElement: null,
  activeElement: null,
  getElementById: (id) => (id === 'category-hover-context-popover' ? null : getOrCreateElem(id)),
  querySelector: (sel) => sel.startsWith('#') ? getOrCreateElem(sel.substring(1)) : new MockElement('div'),
  querySelectorAll: () => [],
  createElement: (tag) => new MockElement(tag),
  addEventListener: (evt, fn) => {
    if (!docListeners[evt]) docListeners[evt] = [];
    docListeners[evt].push(fn);
  },
  dispatchEvent: (evt) => (docListeners[evt.type] || []).forEach(fn => fn(evt)),
  documentElement: new MockElement('html'),
  body: new MockElement('body')
};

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
  location: { search: '', hash: '', href: 'file:///index.html', pathname: '/index.html' },
  history: { pushState: () => {}, replaceState: () => {} },
  navigator: { userAgent: 'test', clipboard: { writeText: () => Promise.resolve() } },
  console,
  setTimeout: (fn) => setTimeout(fn, 0),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: () => {},
  clearInterval: () => {}
};

const sampleWords = [
  { japanese: 'たべる', english: 'to eat', romaji: 'taberu', kanji: '食べる' },
  { japanese: 'のむ', english: 'to drink', romaji: 'nomu', kanji: '飲む' },
  { japanese: 'いく', english: 'to go', romaji: 'iku', kanji: '行く' },
  { japanese: 'くる', english: 'to come', romaji: 'kuru', kanji: '来る' },
  { japanese: 'みる', english: 'to see', romaji: 'miru', kanji: '見る' },
  { japanese: 'きく', english: 'to listen', romaji: 'kiku', kanji: '聞く' },
  { japanese: 'よむ', english: 'to read', romaji: 'yomu', kanji: '読む' }
];

const sampleWordsRaw = sampleWords
  .map(w => `${w.japanese}\n${w.english}\n${w.romaji}\n${w.kanji}`)
  .join('\n\n');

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
  URL,
  allWords: {
    'Lesson 01': sampleWordsRaw
  }
});

const scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });

const getSettings = () => vm.runInContext('currentSettings', ctx);

// Set Lesson 01 active cleanly
getSettings().activeDbGroup = 'N5 Lessons';
getSettings().currentLesson = 'Lesson 01';
getSettings().isHard = false;
getSettings().showKanjiInfo = true; // Verify Special ignores kanji info inside special cards too

// Test 3: Default specialMode is false
console.log('Test 3: Default Special Mode is false and normal cards render 1 card per word');
assert.strictEqual(getSettings().specialMode, false, 'specialMode should default to false');
const chkSpecial = getOrCreateElem('chk-special-mode', 'input');
assert.strictEqual(chkSpecial.checked, false, 'Checkbox starts unchecked');
ctx.renderCards();
const grid = getOrCreateElem('vocab-grid');
assert.strictEqual(grid.classList.contains('special-mode'), false, 'Grid should not have special-mode class when off');
assert.strictEqual(grid.children.length, 7, 'Normal mode renders 7 cards for 7 words');
console.log('  ✓ Default state verified!\n');

// Test 4: Enabling #chk-special-mode renders 5-per-row paired Romaji + English boxes
console.log('Test 4: Enabling Special Mode chunks 7 words into paired rows (5 + 5, then 2 + 2)');
chkSpecial.checked = true;
chkSpecial.dispatchEvent({ type: 'change', target: chkSpecial });

assert.strictEqual(getSettings().specialMode, true, 'specialMode becomes true');
assert.strictEqual(win.localStorage.getItem('n5_special_mode'), 'true', 'n5_special_mode saved to localStorage');
assert.strictEqual(grid.classList.contains('special-mode'), true, 'Grid receives special-mode class');
assert.strictEqual(grid.children.length, 14, '7 words render 14 boxes (7 Romaji + 7 English)');

const expectedOrder = [
  // Chunk 1: Romaji row (w0..w4)
  { idx: '0', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'taberu' },
  { idx: '1', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'nomu' },
  { idx: '2', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'iku' },
  { idx: '3', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'kuru' },
  { idx: '4', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'miru' },
  // Chunk 1: English row (w0..w4)
  { idx: '0', role: 'english', cls: 'special-english-card', rowStart: true, textClass: 'card-english', text: 'to eat' },
  { idx: '1', role: 'english', cls: 'special-english-card', rowStart: false, textClass: 'card-english', text: 'to drink' },
  { idx: '2', role: 'english', cls: 'special-english-card', rowStart: false, textClass: 'card-english', text: 'to go' },
  { idx: '3', role: 'english', cls: 'special-english-card', rowStart: false, textClass: 'card-english', text: 'to come' },
  { idx: '4', role: 'english', cls: 'special-english-card', rowStart: false, textClass: 'card-english', text: 'to see' },
  // Chunk 2: Romaji row (w5..w6)
  { idx: '5', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'kiku' },
  { idx: '6', role: 'romaji', cls: 'special-romaji-card', rowStart: false, textClass: 'card-romaji', text: 'yomu' },
  // Chunk 2: English row (w5..w6)
  { idx: '5', role: 'english', cls: 'special-english-card', rowStart: true, textClass: 'card-english', text: 'to listen' },
  { idx: '6', role: 'english', cls: 'special-english-card', rowStart: false, textClass: 'card-english', text: 'to read' }
];

expectedOrder.forEach((exp, i) => {
  const card = grid.children[i];
  assert.strictEqual(card.getAttribute('data-index'), exp.idx, `Box ${i} data-index mismatch`);
  assert.strictEqual(card.getAttribute('data-special-role'), exp.role, `Box ${i} role mismatch`);
  assert.strictEqual(card.classList.contains('special-card'), true, `Box ${i} missing special-card`);
  assert.strictEqual(card.classList.contains(exp.cls), true, `Box ${i} missing ${exp.cls}`);
  assert.strictEqual(card.classList.contains('special-row-start'), exp.rowStart, `Box ${i} special-row-start mismatch`);
  const contentLines = card.children.filter(c =>
    c.classList.contains('card-romaji') ||
    c.classList.contains('card-english') ||
    c.classList.contains('card-japanese') ||
    c.classList.contains('card-kanji') ||
    c.classList.contains('card-kanji-info')
  );
  assert.strictEqual(contentLines.length, 1, `Box ${i} must render exactly 1 content line`);
  assert.strictEqual(contentLines[0].classList.contains(exp.textClass), true, `Box ${i} content class mismatch`);
  assert.strictEqual(contentLines[0].textContent, exp.text, `Box ${i} text mismatch`);
});
console.log('  ✓ Paired 5-per-row Romaji + English layout verified!\n');

// Test 5: Irrespective of display mode
console.log('Test 5: Display modes do NOT override Special Mode');
['japanese-only', 'kanji-only', 'english-only', 'big-japanese', 'custom'].forEach(mode => {
  getSettings().displayMode = mode;
  ctx.renderCards();
  assert.strictEqual(grid.classList.contains('special-mode'), true, `Mode ${mode}: grid stays special-mode`);
  assert.strictEqual(grid.children.length, 14, `Mode ${mode}: still renders 14 special boxes`);
  assert.strictEqual(grid.children[0].classList.contains(`mode-${mode}`), false, `Mode ${mode}: special card must not carry mode-${mode}`);
  assert.strictEqual(grid.children[0].children.find(c => c.classList.contains('card-romaji')).textContent, 'taberu');
  assert.strictEqual(grid.children[5].children.find(c => c.classList.contains('card-english')).textContent, 'to eat');
});
console.log('  ✓ Display mode independence verified across all modes!\n');

// Test 6: Turning Special Mode OFF restores normal rendering & openModal syncs checkbox
console.log('Test 6: Turning Special Mode OFF restores normal cards & modal sync');
chkSpecial.checked = false;
chkSpecial.dispatchEvent({ type: 'change', target: chkSpecial });
assert.strictEqual(getSettings().specialMode, false);
assert.strictEqual(grid.classList.contains('special-mode'), false);
assert.strictEqual(grid.children.length, 7);

getSettings().specialMode = true;
ctx.openModal('modal-settings');
assert.strictEqual(chkSpecial.checked, true, 'openModal(modal-settings) syncs #chk-special-mode');
console.log('  ✓ Toggle OFF and Settings modal sync verified!\n');

console.log('🎉 ALL TESTS PASSED! Special Mode verified 100%!');
