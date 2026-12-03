const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('🧪 Starting Test Suite: Special Verbs Categories in Others Group...\n');

const baseDir = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(baseDir, 'index.html'), 'utf8');

const expectedScripts = [
  '0 Verbs Data/N4 Verbs/Group 1 - Masu form.js',
  '0 Verbs Data/N4 Verbs/Group 1 - Dictionary form.js',
  '0 Verbs Data/N4 Verbs/Group 1 - te form.js',
  '0 Verbs Data/N4 Verbs/Group 1 - Nai form.js',
  '0 Verbs Data/N4 Verbs/Group 2 - Masu form.js',
  '0 Verbs Data/N4 Verbs/Group 2 - Dictionary form.js',
  '0 Verbs Data/N4 Verbs/Group 2 - Te form.js',
  '0 Verbs Data/N4 Verbs/Group 2 - Nai form.js',
  '0 Verbs Data/N4 Verbs/Group 3 - Masu form.js',
  '0 Verbs Data/N4 Verbs/Group 3 - Dictionary form.js',
  '0 Verbs Data/N4 Verbs/Group 3 - te form.js',
  '0 Verbs Data/N4 Verbs/Group 3 - Nai form.js',
  '0 Verbs Data/N5 Verbs/Group 1 - Masu form.js',
  '0 Verbs Data/N5 Verbs/Group 1 - Dictionary form.js',
  '0 Verbs Data/N5 Verbs/Group 1 - Te form.js',
  '0 Verbs Data/N5 Verbs/Group 1 - Nai form.js',
  '0 Verbs Data/N5 Verbs/Group 2 - Masu form.js',
  '0 Verbs Data/N5 Verbs/Group 2 - Dictionary form.js',
  '0 Verbs Data/N5 Verbs/Group 2 - Te form.js',
  '0 Verbs Data/N5 Verbs/Group 2 - Nai form.js',
  '0 Verbs Data/N5 Verbs/Group 3 - Masu form.js',
  '0 Verbs Data/N5 Verbs/Group 3 - Dictionary form.js',
  '0 Verbs Data/N5 Verbs/Group 3 - Te form.js',
  '0 Verbs Data/N5 Verbs/Group 3 - Nai form.js'
];

// Test 1: Script tags & files exist
console.log('Test 1: Verify all 24 JS files exist and are included in index.html before script.js');
const scriptJsPos = indexHtml.indexOf('src="script.js"');
expectedScripts.forEach(relPath => {
  assert(fs.existsSync(path.join(baseDir, relPath)), `Missing JS file: ${relPath}`);
  const tagPos = indexHtml.indexOf(`src="${relPath}"`);
  assert(tagPos !== -1, `index.html missing <script src="${relPath}">`);
  assert(tagPos < scriptJsPos, `${relPath} must load before script.js`);
});
console.log('  ✓ All 24 script files and tags verified!\n');

// Mock DOM
class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.children = [];
    this.options = [];
    this.listeners = {};
    this.attrs = {};
    this.style = { setProperty: () => {} };
    this.value = '';
    this.textContent = '';
    this.checked = false;
    this._classes = new Set();
    this.classList = {
      add: (...cs) => cs.forEach(c => this._classes.add(c)),
      remove: (...cs) => cs.forEach(c => this._classes.delete(c)),
      contains: (c) => this._classes.has(c),
      toggle: () => {}
    };
  }
  get className() { return Array.from(this._classes).join(' '); }
  set className(val) { this._classes = new Set(String(val || '').split(/\s+/).filter(Boolean)); }
  get innerHTML() { return ''; }
  set innerHTML(val) {
    if (val === '') { this.children = []; this.options = []; }
  }
  appendChild(child) {
    this.children.push(child);
    if (this.tagName === 'SELECT' && child.tagName === 'OPTION') this.options.push(child);
    return child;
  }
  insertBefore(child) { this.children.push(child); return child; }
  remove() {}
  addEventListener(e, fn) { if (!this.listeners[e]) this.listeners[e] = []; this.listeners[e].push(fn); }
  dispatchEvent(e) { (this.listeners[e.type] || []).forEach(fn => fn(e)); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
  closest() { return null; }
  focus() {}
  blur() {}
  select() {}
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
  getElementById: (id) => (id === 'category-hover-context-popover' ? null : getOrCreateElem(id, id.startsWith('select-') ? 'select' : 'div')),
  querySelector: (sel) => sel.startsWith('#') ? getOrCreateElem(sel.substring(1)) : new MockElement('div'),
  querySelectorAll: () => [],
  createElement: (tag) => new MockElement(tag),
  addEventListener: (e, fn) => { if (!docListeners[e]) docListeners[e] = []; docListeners[e].push(fn); },
  dispatchEvent: (e) => (docListeners[e.type] || []).forEach(fn => fn(e)),
  documentElement: new MockElement('html'),
  body: new MockElement('body')
};

let copiedClipboardText = '';
const win = {
  document: doc,
  localStorage: {
    store: {
      // Simulate existing saved words in localStorage (to ensure SP verbs still appear!)
      n5_words: JSON.stringify({
        Questions: [{ japanese: 'だれ', english: 'who', romaji: 'dare', kanji: '誰', tags: [] }],
        Verbs: [{ japanese: 'する', english: 'to do', romaji: 'suru', kanji: '', tags: [] }],
        ZebraCat: [{ japanese: 'しまうま', english: 'zebra', romaji: 'shimauma', kanji: '', tags: [] }]
      })
    },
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
  navigator: {
    userAgent: 'test',
    clipboard: {
      writeText: (txt) => { copiedClipboardText = txt; return Promise.resolve(); }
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
  URL,
  allWords: {
    Questions: 'だれ\nwho\ndare\n誰',
    Verbs: 'する\nto do\nsuru\n',
    ZebraCat: 'しまうま\nzebra\nshimauma\n'
  }
});

// Load all 24 Special Verbs JS files first
expectedScripts.forEach(relPath => {
  vm.runInContext(fs.readFileSync(path.join(baseDir, relPath), 'utf8'), ctx);
});
vm.runInContext(fs.readFileSync(path.join(baseDir, 'script.js'), 'utf8'), ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });

const getSettings = () => vm.runInContext('currentSettings', ctx);
const getWordsDb = () => vm.runInContext('currentWordsDb', ctx);

// Test 2: Exact interleaved counts & order (Masu -> Dictionary -> Te -> Nai)
console.log('Test 2: Verify Special Verb category sizes and Masu -> Dict -> Te -> Nai interleaving');
const db = getWordsDb();
assert.strictEqual(db['SP N4 G1'].length, 121 * 4, 'SP N4 G1 should have 121 * 4 = 484 entries');
assert.strictEqual(db['SP N4 G2'].length, 73 * 4, 'SP N4 G2 should have 73 * 4 = 292 entries');
assert.strictEqual(db['SP N4 G3'].length, 64 * 4, 'SP N4 G3 should have 64 * 4 = 256 entries');
assert.strictEqual(db['SP N5 G1'].length, 87 * 4, 'SP N5 G1 should have 87 * 4 = 348 entries');
assert.strictEqual(db['SP N5 G2'].length, 45 * 4, 'SP N5 G2 should have 45 * 4 = 180 entries');
assert.strictEqual(db['SP N5 G3'].length, 26 * 4, 'SP N5 G3 should have 26 * 4 = 104 entries');

// Spot check SP N5 G1 first two verbs (8 entries)
const spN5G1 = db['SP N5 G1'];
assert.strictEqual(spN5G1[0].japanese, 'ちがいます', 'Verb 0 [0] must be Masu form');
assert.strictEqual(spN5G1[1].japanese, 'ちがう', 'Verb 0 [1] must be Dictionary form');
assert.strictEqual(spN5G1[2].japanese, 'ちがって', 'Verb 0 [2] must be Te form');
assert.strictEqual(spN5G1[3].japanese, 'ちがわない', 'Verb 0 [3] must be Nai form');
assert.strictEqual(spN5G1[4].japanese, 'はたらきます', 'Verb 1 [0] must be next verb Masu form');
assert.strictEqual(spN5G1[5].japanese, 'はたらく', 'Verb 1 [1] must be next verb Dictionary form');
assert.strictEqual(spN5G1[6].japanese, 'はたらいて', 'Verb 1 [2] must be next verb Te form');
assert.strictEqual(spN5G1[7].japanese, 'はたらかない', 'Verb 1 [3] must be next verb Nai form');

// Spot check SP N4 G1 first verb (masu -> dict -> te -> nai)
const spN4G1 = db['SP N4 G1'];
assert.strictEqual(spN4G1.slice(0, 4).length, 4);
assert.notStrictEqual(spN4G1[0].romaji, spN4G1[1].romaji, 'SP N4 G1 Masu and Dict forms must differ');
console.log('  ✓ Exact counts and Masu -> Dict -> Te -> Nai interleaving verified!\n');

// Test 3: Ordering in Others group (must be LAST before Show All Words / Same Meaning / Same Romaji)
console.log('Test 3: Verify SP categories appear LAST in Others group (even with customCategoryOrders)');
getSettings().activeDbGroup = 'Others';
getSettings().customCategoryOrders = {
  Others: ['Verbs', 'Questions']
};
ctx.populateLessonsDropdown();

const selectLesson = getOrCreateElem('select-lesson', 'select');
const dropdownValues = selectLesson.options.map(o => o.value);
const showAllIdx = dropdownValues.indexOf('Show All Words');
assert(showAllIdx > 0, 'Show All Words should be present in Others dropdown');

const spNames = ['SP N4 G1', 'SP N4 G2', 'SP N4 G3', 'SP N5 G1', 'SP N5 G2', 'SP N5 G3'];
const beforeSpecialViews = dropdownValues.slice(0, showAllIdx);
assert.deepStrictEqual(
  beforeSpecialViews.slice(-6),
  spNames,
  `SP categories must be last in Others before Show All Words; got: ${JSON.stringify(beforeSpecialViews)}`
);
assert.strictEqual(beforeSpecialViews.indexOf('ZebraCat') < beforeSpecialViews.indexOf('SP N4 G1'), true, 'Alphabetical Others categories (like ZebraCat) must come BEFORE SP N4 G1');

const lessonsFromHelper = ctx.getLessonsForActiveGroup();
assert.deepStrictEqual(
  Array.from(lessonsFromHelper.slice(-6)),
  spNames,
  'getLessonsForActiveGroup() must also place SP categories last in Others'
);

spNames.forEach(name => {
  assert.strictEqual(ctx.determineGroupForCategory(name), 'Others', `${name} must belong to Others`);
  assert.strictEqual(ctx.cleanCategoryNameForUI(name), name, `${name} UI label must stay intact without stripping G1/G2/G3`);
  const opt = selectLesson.options.find(o => o.value === name);
  assert.strictEqual(opt.textContent, name, `${name} dropdown textContent must match exact name`);
});
console.log('  ✓ Others group ordering and determineGroupForCategory verified!\n');

// Test 4: Rendering cards in SP N5 G1 & Show All / Clipboard isolation
console.log('Test 4: Verify rendering SP N5 G1 and keeping Show All / Clipboard clean');
getSettings().currentLesson = 'SP N5 G1';
getSettings().isHard = false;
ctx.renderCards();
const grid = getOrCreateElem('vocab-grid');
assert.strictEqual(grid.children.length, 348, 'Rendered grid must show all 348 verb cards for SP N5 G1');

const showAll = ctx.getShowAllWords();
assert.strictEqual(showAll.some(w => w.japanese === 'ちがって'), false, 'Show All Words should exclude SP verb conjugations');

ctx.copySettingsToClipboard();
assert.strictEqual(copiedClipboardText.includes('allWords["SP N4 G1"]'), false, 'Clipboard export should not duplicate SP N4 G1 into words.js');
console.log('  ✓ Rendering and Show All / Clipboard isolation verified!\n');

console.log('🎉 ALL TESTS PASSED! Special Verbs Categories verified 100%!');
