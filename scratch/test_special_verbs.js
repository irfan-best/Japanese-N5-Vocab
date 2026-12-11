const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('🧪 Starting Test Suite: Special Verbs N4/N5 Toggle & 10-Form Order...\n');

const baseDir = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(baseDir, 'index.html'), 'utf8');

const formFileMatchers = [
  'Masu form',
  'Dictionary form',
  'Te form',
  'Nai form',
  'Potential form',
  'Volitional form',
  'Imperative form',
  'Conditional form',
  'Passive form',
  'Causative form'
];

const expectedScripts = [];
for (const folder of ['N4 Verbs', 'N5 Verbs']) {
  const dirFiles = fs.readdirSync(path.join(baseDir, '0 Verbs Data', folder));
  for (const g of [1, 2, 3]) {
    for (const formMatch of formFileMatchers) {
      const f = dirFiles.find(x =>
        x.toLowerCase().endsWith('.js') &&
        x.toLowerCase().includes(`group ${g}`) &&
        x.toLowerCase().includes(formMatch.toLowerCase())
      );
      assert(f, `Missing .js file for ${folder} Group ${g} - ${formMatch}`);
      expectedScripts.push(`0 Verbs Data/${folder}/${f}`);
    }
  }
}

// Test 1: Script tags, JS files, and #chk-special-verbs-n4 exist
console.log('Test 1: Verify all 60 JS files, <script> tags, and #chk-special-verbs-n4 in index.html');
assert.strictEqual(expectedScripts.length, 60, 'Should have 60 Special Verbs .js files');
const scriptJsPos = indexHtml.indexOf('src="script.js"');
expectedScripts.forEach(relPath => {
  assert(fs.existsSync(path.join(baseDir, relPath)), `Missing JS file: ${relPath}`);
  const tagPos = indexHtml.indexOf(`src="${relPath}"`);
  assert(tagPos !== -1, `index.html missing <script src="${relPath}">`);
  assert(tagPos < scriptJsPos, `${relPath} must load before script.js`);
});
assert(indexHtml.includes('id="chk-special-verbs-n4"'), 'index.html must include #chk-special-verbs-n4');
assert(indexHtml.includes('<span>N4</span>'), 'index.html must label checkbox N4');
console.log('  ✓ All 60 script files/tags and #chk-special-verbs-n4 verified!\n');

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

// Load all 60 Special Verbs JS files first
expectedScripts.forEach(relPath => {
  vm.runInContext(fs.readFileSync(path.join(baseDir, relPath), 'utf8'), ctx);
});
vm.runInContext(fs.readFileSync(path.join(baseDir, 'script.js'), 'utf8'), ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });

const getSettings = () => vm.runInContext('currentSettings', ctx);
const getWordsDb = () => vm.runInContext('currentWordsDb', ctx);
const chkN4 = getOrCreateElem('chk-special-verbs-n4', 'input');
const selectLesson = getOrCreateElem('select-lesson', 'select');

// Test 2: Default ("N4" OFF) -> only 3 N5 categories shown, and only Masu/Dict/Te/Nai forms
console.log('Test 2: When N4 is NOT enabled, show only SP N5 G1..G3 and only 4 forms (Masu, Dict, Te, Nai)');
assert.strictEqual(getSettings().specialVerbsN4Enabled, false, 'N4 checkbox should default to false');
assert.strictEqual(chkN4.checked, false, 'N4 checkbox starts unchecked');

getSettings().activeDbGroup = 'Others';
getSettings().customCategoryOrders = { Others: ['Verbs', 'Questions'] };
ctx.populateLessonsDropdown();

let dropdownValues = selectLesson.options.map(o => o.value);
let showAllIdx = dropdownValues.indexOf('Show All Words');
let beforeSpecialViews = dropdownValues.slice(0, showAllIdx);

const n5OnlyNames = ['SP N5 G1', 'SP N5 G2', 'SP N5 G3'];
const all6Names = ['SP N4 G1', 'SP N4 G2', 'SP N4 G3', 'SP N5 G1', 'SP N5 G2', 'SP N5 G3'];

assert.deepStrictEqual(
  beforeSpecialViews.slice(-3),
  n5OnlyNames,
  `When N4 is OFF, last categories in Others must be ${JSON.stringify(n5OnlyNames)}; got ${JSON.stringify(beforeSpecialViews)}`
);
['SP N4 G1', 'SP N4 G2', 'SP N4 G3'].forEach(n4Cat => {
  assert.strictEqual(dropdownValues.includes(n4Cat), false, `${n4Cat} must NOT appear when N4 is OFF`);
  assert.strictEqual(getWordsDb()[n4Cat], undefined, `${n4Cat} must NOT be populated when N4 is OFF`);
});
assert.strictEqual(ctx.getAllAppCategories().some(c => c.name.startsWith('SP N4 ')), false, 'Category Jump must exclude SP N4 when OFF');

let db = getWordsDb();
assert.strictEqual(db['SP N5 G1'].length, 87 * 4, 'When N4 is OFF, SP N5 G1 must only include Masu/Dict/Te/Nai (87 * 4 = 348)');
assert.strictEqual(db['SP N5 G2'].length, 45 * 4, 'SP N5 G2 has 45 * 4 = 180');
assert.strictEqual(db['SP N5 G3'].length, 26 * 4, 'SP N5 G3 has 26 * 4 = 104');
assert.strictEqual(db['SP N5 G1'][0].japanese, 'ちがいます');
assert.strictEqual(db['SP N5 G1'][1].japanese, 'ちがう');
assert.strictEqual(db['SP N5 G1'][2].japanese, 'ちがって');
assert.strictEqual(db['SP N5 G1'][3].japanese, 'ちがわない');
assert.strictEqual(db['SP N5 G1'][4].japanese, 'はたらきます');
console.log('  ✓ N4 OFF state (only 3 N5 categories, 4 forms each) verified!\n');

// Test 3: Enabling "N4" checkbox -> all 6 categories shown + all 10 real verb forms in exact order
console.log('Test 3: Enabling N4 shows all 6 categories and interleaves all 10 real verb forms in exact order');
chkN4.checked = true;
chkN4.dispatchEvent({ type: 'change', target: chkN4 });

assert.strictEqual(getSettings().specialVerbsN4Enabled, true, 'specialVerbsN4Enabled should be true');
assert.strictEqual(win.localStorage.getItem('n5_special_verbs_n4'), 'true', 'n5_special_verbs_n4 saved');

db = getWordsDb();
assert.strictEqual(db['SP N4 G1'].length, 121 * 10, 'SP N4 G1 has 121 * 10 = 1210 entries');
assert.strictEqual(db['SP N4 G2'].length, 73 * 10, 'SP N4 G2 has 73 * 10 = 730 entries');
assert.strictEqual(db['SP N4 G3'].length, 64 * 10, 'SP N4 G3 has 64 * 10 = 640 entries');
assert.strictEqual(db['SP N5 G1'].length, 87 * 10, 'SP N5 G1 has 87 * 10 = 870 entries');
assert.strictEqual(db['SP N5 G2'].length, 45 * 10, 'SP N5 G2 has 45 * 10 = 450 entries');
assert.strictEqual(db['SP N5 G3'].length, 26 * 10, 'SP N5 G3 has 26 * 10 = 260 entries');

// Spot check kakimasu (#11 -> index 10*10 = 100) in SP N5 G1
assert.deepStrictEqual(
  Array.from(db['SP N5 G1'].slice(100, 110).map(w => w.japanese)),
  ['かきます', 'かく', 'かいて', 'かかない', 'かけます', 'かこう', 'かけ', 'かけば', 'かかれます', 'かかせます'],
  'kakimasu must appear in exact 10-form order'
);

// Spot check aimasu (#14 -> index 13*10 = 130) passive/causative exception i -> wa
assert.deepStrictEqual(
  Array.from(db['SP N5 G1'].slice(130, 140).map(w => w.romaji)),
  [
    'Aimasu [tomodachi ni ~]',
    'Au [tomodachi ni ~]',
    'Atte [tomodachi ni ~]',
    'Awanai [tomodachi ni ~]',
    'Aemasu [tomodachi ni ~]',
    'Aou [tomodachi ni ~]',
    'Ae [tomodachi ni ~]',
    'Aeba [tomodachi ni ~]',
    'Awaremasu [tomodachi ni ~]',
    'Awasemasu [tomodachi ni ~]'
  ],
  'aimasu passive/causative must use wa and preserve [tomodachi ni ~]'
);

// Spot check G3 shimasu (#2 -> index 10) and kimasu (#26 -> index 250)
assert.deepStrictEqual(
  Array.from(db['SP N5 G3'].slice(10, 20).map(w => w.romaji)),
  ['Shimasu', 'Suru', 'Shite', 'Shinai', 'Dekimasu', 'Shiyou', 'Shiro', 'Sureba', 'Saremasu', 'Sasemasu'],
  'G3 shimasu must follow exact 10 forms'
);
assert.deepStrictEqual(
  Array.from(db['SP N5 G3'].slice(250, 260).map(w => w.romaji)),
  ['Kimasu', 'Kuru', 'Kite', 'Konai', 'Koraremasu', 'Koyou', 'Koi', 'Kureba', 'Koraremasu', 'Kosasemasu'],
  'G3 kimasu must follow exact 10 forms'
);

dropdownValues = selectLesson.options.map(o => o.value);
showAllIdx = dropdownValues.indexOf('Show All Words');
beforeSpecialViews = dropdownValues.slice(0, showAllIdx);
assert.deepStrictEqual(
  beforeSpecialViews.slice(-6),
  all6Names,
  `When N4 is ON, last 6 categories in Others must be ${JSON.stringify(all6Names)}`
);
assert.deepStrictEqual(
  Array.from(ctx.getLessonsForActiveGroup().slice(-6)),
  all6Names,
  'getLessonsForActiveGroup() must list all 6 categories last in Others when N4 is ON'
);
all6Names.forEach(name => {
  assert.strictEqual(ctx.determineGroupForCategory(name), 'Others');
  assert.strictEqual(ctx.cleanCategoryNameForUI(name), name);
});
console.log('  ✓ N4 ON state (all 6 categories + exact 10-form order on real data) verified!\n');

// Test 4: Toggling N4 back OFF switches away from SP N4 G1 and drops forms 5..10
console.log('Test 4: Toggling N4 back OFF removes N4 categories and drops forms 5..10');
getSettings().currentLesson = 'SP N4 G1';
chkN4.checked = false;
chkN4.dispatchEvent({ type: 'change', target: chkN4 });

assert.strictEqual(getSettings().specialVerbsN4Enabled, false);
assert.strictEqual(getWordsDb()['SP N5 G1'].length, 87 * 4, '87 * 4 = 348 entries when N4 is OFF');
assert.deepStrictEqual(
  Array.from(getWordsDb()['SP N5 G1'].slice(0, 8).map(w => w.japanese)),
  ['ちがいます', 'ちがう', 'ちがって', 'ちがわない', 'はたらきます', 'はたらく', 'はたらいて', 'はたらかない']
);
assert.notStrictEqual(getSettings().currentLesson, 'SP N4 G1', 'Active lesson switches off hidden N4 category');

getSettings().specialVerbsN4Enabled = true;
ctx.openModal('modal-settings');
assert.strictEqual(chkN4.checked, true, 'openModal(modal-settings) syncs #chk-special-verbs-n4');

const showAll = ctx.getShowAllWords();
assert.strictEqual(showAll.some(w => w.japanese === 'ちがって'), false, 'Show All Words keeps SP categories excluded');
ctx.copySettingsToClipboard();
assert.strictEqual(copiedClipboardText.includes('allWords["SP N5 G1"]'), false, 'Clipboard export skips base SP categories');
console.log('  ✓ Toggle OFF fallback, modal sync, Show All, and Clipboard isolation verified!\n');

console.log('🎉 ALL TESTS PASSED! Special Verbs N4/N5 Toggle & 10-Form Order verified 100%!');
