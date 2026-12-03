const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('🧪 Starting Test Suite: Card Hover Progress Indicator (completed/left)...\n');

// Test 1: CSS rules in style.css
console.log('Test 1: Verify .card-hover-progress CSS rules in style.css');
const styleCss = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
assert(styleCss.includes('.card-hover-progress'), 'style.css must define .card-hover-progress');
assert(/\.vocab-card:hover\s+\.card-hover-progress/.test(styleCss), 'style.css must show .card-hover-progress on .vocab-card:hover');
console.log('  ✓ CSS rules verified!\n');

// Mock DOM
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
      _classes: new Set(),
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
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length > 0 ? all[0] : null;
  }
  querySelectorAll(sel) {
    const res = [];
    const walk = (n) => {
      if (sel.startsWith('.') && (n.className || '').split(/\s+/).includes(sel.substring(1))) res.push(n);
      else if (sel.startsWith('#') && n.id === sel.substring(1)) res.push(n);
      for (const ch of n.children) walk(ch);
    };
    for (const ch of this.children) walk(ch);
    return res;
  }
}

const elements = new Map();
const getOrCreateElem = (id, tag = 'div') => {
  if (!elements.has(id)) elements.set(id, new MockElement(tag, id));
  return elements.get(id);
};

const vocabGrid = getOrCreateElem('vocab-grid', 'div');
const docListeners = {};
const doc = {
  getElementById: (id) => getOrCreateElem(id),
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
  location: { search: '', hash: '', href: 'file:///c:/Custom%20Documents/japanese-n5-vocab/index.html', pathname: '/index.html' },
  history: { pushState: () => {}, replaceState: () => {} },
  navigator: { userAgent: 'test', clipboard: { writeText: () => Promise.resolve() } },
  console,
  setTimeout: (fn) => setTimeout(fn, 0),
  clearTimeout: () => {},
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

let scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
scriptCode += `\nglobalThis.testEnv = {
  loadState,
  renderCards,
  clearAllStateCaches,
  getSettings: () => currentSettings,
  getStandardDb: () => currentWordsDb
};`;

vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });
const testEnv = vm.runInContext('globalThis.testEnv', ctx);
testEnv.loadState();

// Test 2: 100 words category -> check 1st (1/99), 41st (41/59), 100th (100/0)
console.log('Test 2: Category with 100 words checks (1/99), (41/59), and (100/0)');
const db = testEnv.getStandardDb();
const words100 = [];
for (let i = 1; i <= 100; i++) {
  words100.push({ japanese: `ことば${i}`, english: `word ${i}`, romaji: `kotoba${i}`, kanji: `言葉${i}`, tags: [] });
}
db['Lesson 01'] = words100;
db['Lesson 01 - Hard'] = [];
testEnv.getSettings().activeDbGroup = 'N5 Lessons';
testEnv.getSettings().currentLesson = 'Lesson 01';
testEnv.getSettings().isHard = false;
testEnv.clearAllStateCaches();
testEnv.renderCards();

assert.strictEqual(vocabGrid.children.length, 100, 'Must render 100 cards');

const card1 = vocabGrid.children[0];
const badge1 = card1.querySelector('.card-hover-progress');
assert.ok(badge1, '1st card must contain .card-hover-progress');
assert.strictEqual(badge1.textContent, '(1/99)', '1st word of 100 must show (1/99)');
assert.strictEqual(card1.getAttribute('title'), '(1/99)', '1st card tooltip must show (1/99)');

const card41 = vocabGrid.children[40];
const badge41 = card41.querySelector('.card-hover-progress');
assert.strictEqual(badge41.textContent, '(41/59)', '41st word of 100 must show (41/59)');
assert.strictEqual(card41.getAttribute('title'), '(41/59)', '41st card tooltip must show (41/59)');

const card100 = vocabGrid.children[99];
const badge100 = card100.querySelector('.card-hover-progress');
assert.strictEqual(badge100.textContent, '(100/0)', '100th word of 100 must show (100/0)');
assert.strictEqual(card100.getAttribute('title'), '(100/0)', '100th card tooltip must show (100/0)');
console.log('  ✓ 100-word category progress counts verified: (1/99), (41/59), (100/0)!\n');

// Test 3: Copied category tooltip preserves both progress (completed/left) and "Copied to:" list
console.log('Test 3: Card present in other category shows both progress and Copied to list');
db['Custom Notes'] = [words100[40]];
testEnv.clearAllStateCaches();
testEnv.renderCards();
const updatedCard41 = vocabGrid.children[40];
const title41 = updatedCard41.getAttribute('title');
assert(title41.startsWith('(41/59)\nCopied to:\n'), 'Tooltip must start with (41/59) followed by Copied to list');
assert(title41.includes('Custom Notes'), 'Tooltip must preserve copied category name');
assert.strictEqual(updatedCard41.querySelector('.card-hover-progress').textContent, '(41/59)', 'Hover pill still shows (41/59)');
console.log('  ✓ Tooltip preserves progress + copied categories cleanly!\n');

// Test 4: Single-word category shows (1/0)
console.log('Test 4: Single-word category shows (1/0)');
db['Lesson 02'] = [{ japanese: 'ひとつ', english: 'one', romaji: 'hitotsu', kanji: '一つ', tags: [] }];
db['Lesson 02 - Hard'] = [];
testEnv.getSettings().currentLesson = 'Lesson 02';
testEnv.clearAllStateCaches();
testEnv.renderCards();
assert.strictEqual(vocabGrid.children.length, 1);
assert.strictEqual(vocabGrid.children[0].querySelector('.card-hover-progress').textContent, '(1/0)');
assert.strictEqual(vocabGrid.children[0].getAttribute('title'), '(1/0)');
console.log('  ✓ Single-word category (1/0) verified!\n');

console.log('🎉 ALL TESTS PASSED! Card Hover Progress Indicator verified 100%!');
