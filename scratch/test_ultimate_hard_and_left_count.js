const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log("🧪 Starting Test Suite: Ultimate Hard Sky Blue & Left/Rem Count...\n");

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
    if (this.tagName === 'SELECT' && child.tagName === 'OPTION') {
      this.options.push(child);
    }
    return child;
  }

  insertBefore(newChild, refChild) {
    newChild.parentElement = this;
    const idx = this.children.indexOf(refChild);
    if (idx === -1) {
      this.children.push(newChild);
    } else {
      this.children.splice(idx, 0, newChild);
    }
    return newChild;
  }

  closest(sel) {
    let cur = this;
    while (cur) {
      if (sel.startsWith('.') && (cur.className || '').split(' ').includes(sel.substring(1))) return cur;
      if (sel.startsWith('#') && cur.id === sel.substring(1)) return cur;
      if (cur.tagName && cur.tagName.toLowerCase() === sel.toLowerCase()) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }

  dispatchEvent(event) {
    const fns = this.listeners[event.type] || [];
    fns.forEach(fn => fn(event));
  }

  setAttribute(k, v) { this[k] = v; }
  getAttribute(k) { return this[k]; }
  removeAttribute(k) { delete this[k]; }
  focus() {}
  blur() {}
  scrollIntoView() {}

  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length > 0 ? all[0] : null;
  }

  querySelectorAll(sel) {
    const results = [];
    const check = (node) => {
      if (sel.startsWith('.') && (node.className || '').split(' ').includes(sel.substring(1))) {
        results.push(node);
      } else if (sel.startsWith('#') && node.id === sel.substring(1)) {
        results.push(node);
      } else if (sel.toLowerCase() === node.tagName.toLowerCase()) {
        results.push(node);
      } else if (sel.includes('[for="') && sel.includes('"]')) {
        const m = sel.match(/\[for="(.*?)"\]/);
        if (m && (node.htmlFor === m[1] || node['for'] === m[1])) results.push(node);
      }
      for (const ch of node.children) check(ch);
    };
    for (const ch of this.children) check(ch);
    return results;
  }
}

const elements = new Map();
function getOrCreateElem(id, tag = 'div') {
  if (!elements.has(id)) {
    elements.set(id, new MockElement(tag, id));
  }
  return elements.get(id);
}

// Build UI elements
const segControl = new MockElement('div');
segControl.className = 'segmented-control';

const modeNormal = getOrCreateElem('mode-normal', 'input');
modeNormal.type = 'radio';
modeNormal.value = 'normal';
modeNormal.checked = true;

const labelNormal = new MockElement('label');
labelNormal.htmlFor = 'mode-normal';
labelNormal.textContent = 'Normal';

const modeHard = getOrCreateElem('mode-hard', 'input');
modeHard.type = 'radio';
modeHard.value = 'hard';

const labelHard = new MockElement('label');
labelHard.htmlFor = 'mode-hard';
labelHard.textContent = 'Hard';

segControl.appendChild(modeNormal);
segControl.appendChild(labelNormal);
segControl.appendChild(modeHard);
segControl.appendChild(labelHard);

// Stats panel
const statsPanel = new MockElement('div');
statsPanel.className = 'stats-panel';

const statHardItem = new MockElement('div');
statHardItem.className = 'stat-item';
const statHardLabel = new MockElement('span');
statHardLabel.className = 'stat-label';
statHardLabel.textContent = 'Hard:';
const statHardCount = getOrCreateElem('stat-hard-count', 'span');
statHardCount.className = 'stat-value';
statHardItem.appendChild(statHardLabel);
statHardItem.appendChild(statHardCount);
statsPanel.appendChild(statHardItem);

const statMainItem = getOrCreateElem('stat-ultimate-main-item', 'div');
statMainItem.className = 'stat-item hidden';
const statMainWords = getOrCreateElem('stat-ultimate-main-words', 'span');
statMainItem.appendChild(statMainWords);
statsPanel.appendChild(statMainItem);

const statDumpsItem = getOrCreateElem('stat-ultimate-dumps-item', 'div');
statDumpsItem.className = 'stat-item hidden';
const statDumpsWords = getOrCreateElem('stat-ultimate-dumps-words', 'span');
statDumpsItem.appendChild(statDumpsWords);
statsPanel.appendChild(statDumpsItem);

const statLeftItem = getOrCreateElem('stat-ultimate-left-item', 'div');
statLeftItem.className = 'stat-item hidden';
const statLeftWords = getOrCreateElem('stat-ultimate-left-words', 'span');
statLeftItem.appendChild(statLeftWords);
statsPanel.appendChild(statLeftItem);

// Other required DOM elements for script.js
const vocabGrid = getOrCreateElem('vocab-grid', 'div');
const selectLesson = getOrCreateElem('select-lesson', 'select');
const statCurrentLesson = getOrCreateElem('stat-current-lesson', 'span');
const statTotalWords = getOrCreateElem('stat-total-words', 'span');
const statNormalCount = getOrCreateElem('stat-normal-count', 'span');
const statSelectedCount = getOrCreateElem('stat-selected-count', 'span');
const statSelectedItem = getOrCreateElem('stat-selected-item', 'div');
const searchInput = getOrCreateElem('global-search-input', 'input');
const emptyState = getOrCreateElem('empty-state', 'div');

const doc = {
  getElementById: (id) => getOrCreateElem(id),
  querySelector: (sel) => {
    if (sel.startsWith('#')) return getOrCreateElem(sel.substring(1));
    if (sel === 'label[for="mode-hard"]') return labelHard;
    if (sel === 'label[for="mode-normal"]') return labelNormal;
    if (sel === '.segmented-control') return segControl;
    if (sel === '.stats-panel') return statsPanel;
    if (sel === '.toggle-group') return new MockElement('div');
    if (sel === '.management-panel') return new MockElement('div');
    return new MockElement('div');
  },
  querySelectorAll: (sel) => [],
  createElement: (tag) => new MockElement(tag),
  addEventListener: () => {},
  documentElement: new MockElement('html'),
  body: new MockElement('body')
};

const localStorageStore = {};
const win = {
  document: doc,
  localStorage: {
    getItem: (k) => localStorageStore[k] || null,
    setItem: (k, v) => { localStorageStore[k] = String(v); },
    removeItem: (k) => { delete localStorageStore[k]; },
    clear: () => { for (const k in localStorageStore) delete localStorageStore[k]; }
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  speechSynthesis: { speak: () => {}, cancel: () => {}, getVoices: () => [] },
  SpeechSynthesisUtterance: function() {},
  location: { search: '', hash: '' },
  history: { pushState: () => {}, replaceState: () => {} },
  navigator: { userAgent: 'test', clipboard: { writeText: () => Promise.resolve() } },
  console: console,
  setTimeout: (fn) => setTimeout(fn, 0),
  clearTimeout: () => {},
  setInterval: () => {},
  clearInterval: () => {}
};

// Create VM context
const ctx = vm.createContext({
  window: win,
  document: doc,
  localStorage: win.localStorage,
  navigator: win.navigator,
  console: console,
  setTimeout: win.setTimeout,
  clearTimeout: win.clearTimeout,
  setInterval: win.setInterval,
  clearInterval: win.clearInterval,
  SpeechSynthesisUtterance: win.SpeechSynthesisUtterance
});

// Load script.js - attach globals so we can access from test
console.log("Loading script.js into VM context...");
let scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
// Expose variables to context window/global
scriptCode += '\nglobalThis.testEnv = { getSettings: () => currentSettings, setSettings: (s) => Object.assign(currentSettings, s), setUltimateDb: (db) => { currentUltimateWordsDb = db; }, setWordsDb: (db) => { currentWordsDb = db; }, renderCards };';

vm.runInContext(scriptCode, ctx);

const testEnv = vm.runInContext("globalThis.testEnv", ctx);
console.log("✓ script.js loaded successfully!\n");

// Test 1: Check CSS rules in style.css
console.log("Test 1: Verify CSS rules in style.css");
const styleCss = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
assert(styleCss.includes('.segmented-control label[for="mode-hard"].hard-has-words'), "style.css must style label[for='mode-hard'].hard-has-words");
assert(styleCss.includes('#38bdf8'), "style.css must contain sky blue #38bdf8");
assert(styleCss.includes('.stat-item.hard-has-words'), "style.css must style stat-item.hard-has-words");
console.log("  ✓ style.css rules verified!\n");

// Test 2: Check HTML in index.html
console.log("Test 2: Verify HTML in index.html");
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('id="stat-ultimate-left-item"'), "index.html must include #stat-ultimate-left-item");
assert(indexHtml.includes('id="stat-ultimate-left-words"'), "index.html must include #stat-ultimate-left-words");
// Check order: dumps-item followed by left-item
const dumpsIdx = indexHtml.indexOf('id="stat-ultimate-dumps-item"');
const leftIdx = indexHtml.indexOf('id="stat-ultimate-left-item"');
assert(dumpsIdx !== -1 && leftIdx !== -1 && dumpsIdx < leftIdx, "left-item must come after dumps-item");
console.log("  ✓ index.html structure verified!\n");

// Set up sample Ultimate database
testEnv.setSettings({ activeDbGroup: "Ultimate Main" });
testEnv.setUltimateDb({
  'Cat1': [
    { japanese: '言葉1', english: 'word1', romaji: 'kotoba1' },
    { japanese: '言葉2', english: 'word2', romaji: 'kotoba2' }
  ],
  'Cat1 - Hard': [
    { japanese: '難1', english: 'hard1', romaji: 'nan1' }
  ],
  'Cat2': [
    { japanese: '言葉3', english: 'word3', romaji: 'kotoba3' },
    { japanese: '言葉4', english: 'word4', romaji: 'kotoba4' }
  ],
  'Cat2 - Hard': [], // 0 hard words
  'Cat3': [
    { japanese: '言葉5', english: 'word5', romaji: 'kotoba5' }
  ],
  'Cat3 - Hard': [
    { japanese: '難2', english: 'hard2', romaji: 'nan2' },
    { japanese: '難3', english: 'hard3', romaji: 'nan3' }
  ]
});

// Test 3: Ultimate mode with hard words (Cat1 has 1 hard word)
console.log("Test 3: Ultimate mode with hard words (Cat1)");
testEnv.setSettings({ currentLesson: 'Cat1', isHard: false });
testEnv.renderCards();

assert(labelHard.classList.contains('hard-has-words'), "labelHard must have class hard-has-words when Cat1 has hard words");
assert.strictEqual(labelHard.style.color, '#38bdf8', "labelHard text color must be #38bdf8");
assert(statHardItem.classList.contains('hard-has-words'), "statHardItem must have class hard-has-words");
assert.strictEqual(statHardCount.textContent, 1, "statHardCount should be 1");
console.log("  ✓ Cat1 hard text is sky blue (#38bdf8)!\n");

// Test 4: Ultimate mode without hard words (Cat2 has 0 hard words)
console.log("Test 4: Ultimate mode without hard words (Cat2)");
testEnv.setSettings({ currentLesson: 'Cat2' });
testEnv.renderCards();

assert(!labelHard.classList.contains('hard-has-words'), "labelHard must NOT have class hard-has-words when Cat2 has 0 hard words");
assert.strictEqual(labelHard.style.color, '', "labelHard color must be reset to empty");
assert(!statHardItem.classList.contains('hard-has-words'), "statHardItem must NOT have class hard-has-words");
console.log("  ✓ Cat2 hard text is reset to normal!\n");

// Test 5: Non-Ultimate mode (Standard N5) with hard words
console.log("Test 5: Non-Ultimate mode (Standard words.js)");
testEnv.setSettings({
  activeDbGroup: "N5",
  currentLesson: 'Lesson 1'
});
testEnv.setWordsDb({
  'Lesson 1': [{ japanese: 'a' }],
  'Lesson 1 - Hard': [{ japanese: 'ah' }]
});
testEnv.renderCards();

assert(!labelHard.classList.contains('hard-has-words'), "In non-ultimate mode, labelHard must NOT have hard-has-words");
assert.strictEqual(labelHard.style.color, '', "In non-ultimate mode, labelHard color must be empty");
assert(statLeftItem.classList.contains('hidden'), "In non-ultimate mode, statLeftItem must be hidden");
console.log("  ✓ Non-Ultimate mode correctly ignores hard-has-words and hides statLeftItem!\n");

// Switch back to Ultimate
testEnv.setSettings({ activeDbGroup: "Ultimate Main" });

// Test 6: Left Count and Remaining calculation in Ultimate mode
// Total Main words = (2 + 1) + (2 + 0) + (1 + 2) = 8 words.
// Ordered cats: Cat1, Cat2, Cat3
console.log("Test 6: Left/Rem Count progression across categories");

// Cat1 (index 0): Left = 0, Remaining = 8 - 0 = 8.
testEnv.setSettings({ currentLesson: 'Cat1' });
testEnv.renderCards();
assert(!statLeftItem.classList.contains('hidden'), "statLeftItem must be visible for Cat1");
assert.strictEqual(statLeftWords.textContent, '0/8', "Cat1 Left/Rem should be '0/8'");
console.log(`  ✓ Cat1 Left/Rem: ${statLeftWords.textContent}`);

// Cat2 (index 1): Left = Cat1(3) = 3, Remaining = 8 - 3 = 5.
testEnv.setSettings({ currentLesson: 'Cat2' });
testEnv.renderCards();
assert(!statLeftItem.classList.contains('hidden'), "statLeftItem must be visible for Cat2");
assert.strictEqual(statLeftWords.textContent, '3/5', "Cat2 Left/Rem should be '3/5'");
console.log(`  ✓ Cat2 Left/Rem: ${statLeftWords.textContent}`);

// Cat3 (index 2): Left = Cat1(3) + Cat2(2) = 5, Remaining = 8 - 5 = 3.
testEnv.setSettings({ currentLesson: 'Cat3' });
testEnv.renderCards();
assert(!statLeftItem.classList.contains('hidden'), "statLeftItem must be visible for Cat3");
assert.strictEqual(statLeftWords.textContent, '5/3', "Cat3 Left/Rem should be '5/3'");
console.log(`  ✓ Cat3 Left/Rem: ${statLeftWords.textContent}`);

// Test 7: Reserved views in Ultimate mode
console.log("\nTest 7: Reserved views in Ultimate mode (Search Results, Show All Words)");
testEnv.setSettings({ currentLesson: 'Show All Words' });
testEnv.renderCards();
assert(statLeftItem.classList.contains('hidden'), "statLeftItem must be hidden in Show All Words");
console.log("  ✓ Show All Words hides Left/Rem item!");

testEnv.setSettings({ currentLesson: 'Search Results' });
testEnv.renderCards();
assert(statLeftItem.classList.contains('hidden'), "statLeftItem must be hidden in Search Results");
console.log("  ✓ Search Results hides Left/Rem item!");

console.log("\n🎉 ALL TESTS PASSED SUCCESSFULLY! 100% VERIFIED!");
