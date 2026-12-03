const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log("🧪 Starting Test Suite: Edit Word Kanji Links (WaniKani)...\n");

// 1. Verify index.html contains clickable label
console.log("Test 1: Verify index.html structure");
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('id="label-edit-word-kanji"'), "index.html must have id='label-edit-word-kanji'");
assert(indexHtml.includes('class="clickable-kanji-label"'), "index.html must have class='clickable-kanji-label'");
assert(indexHtml.includes('for="edit-word-kanji"'), "label must be for 'edit-word-kanji'");
console.log("  ✓ index.html structure verified!\n");

// 2. Verify style.css rules
console.log("Test 2: Verify style.css rules");
const styleCss = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
assert(styleCss.includes('.clickable-kanji-label'), "style.css must have .clickable-kanji-label");
assert(styleCss.includes('cursor: pointer'), "style.css must set cursor: pointer for .clickable-kanji-label");
assert(styleCss.includes('#38bdf8'), "style.css must use accent sky blue color");
console.log("  ✓ style.css rules verified!\n");

// 3. Mock DOM & Window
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
      toggle: (c) => {
        if (this.classList._classes.has(c)) this.classList._classes.delete(c);
        else this.classList._classes.add(c);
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
    return child;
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
  focus() { this.focused = true; }
  select() {}
  scrollIntoView() {}
  remove() {
    if (this.parentElement) {
      const idx = this.parentElement.children.indexOf(this);
      if (idx !== -1) this.parentElement.children.splice(idx, 1);
    }
  }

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

// Edit Modal elements
const modalEdit = getOrCreateElem('modal-edit-word', 'div');
const editJp = getOrCreateElem('edit-word-japanese', 'input');
const editEng = getOrCreateElem('edit-word-english', 'input');
const editRomaji = getOrCreateElem('edit-word-romaji', 'input');
const editKanji = getOrCreateElem('edit-word-kanji', 'input');
const editTags = getOrCreateElem('edit-word-tags', 'input');
const btnSaveWord = getOrCreateElem('btn-save-word', 'button');
const btnPlayAll = getOrCreateElem('btn-play-all', 'button');
const playIcon = new MockElement('svg');
playIcon.className = 'play-icon';
const pauseIcon = new MockElement('svg');
pauseIcon.className = 'pause-icon';
const textSpan = new MockElement('span');
btnPlayAll.appendChild(playIcon);
btnPlayAll.appendChild(pauseIcon);
btnPlayAll.appendChild(textSpan);

const labelEditKanji = new MockElement('label', 'label-edit-word-kanji');
labelEditKanji.htmlFor = 'edit-word-kanji';
labelEditKanji.textContent = 'Kanji';

const openedUrls = [];
const toasts = [];

const docListeners = {};
const doc = {
  getElementById: (id) => getOrCreateElem(id),
  querySelector: (sel) => {
    if (sel.startsWith('#')) return getOrCreateElem(sel.substring(1));
    if (sel === 'label[for="edit-word-kanji"]') return labelEditKanji;
    return new MockElement('div');
  },
  querySelectorAll: () => [],
  createElement: (tag) => new MockElement(tag),
  addEventListener: (evt, fn) => {
    if (!docListeners[evt]) docListeners[evt] = [];
    docListeners[evt].push(fn);
  },
  dispatchEvent: (evt) => {
    (docListeners[evt.type] || []).forEach(fn => fn(evt));
  },
  documentElement: new MockElement('html'),
  body: new MockElement('body')
};

const win = {
  document: doc,
  localStorage: {
    store: {},
    getItem(k) { return this.store[k] || null; },
    setItem(k, v) { this.store[k] = String(v); },
    removeItem(k) { delete this.store[k]; },
    clear() { this.store = {}; }
  },
  open: (url, target) => {
    openedUrls.push({ url, target });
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

console.log("Loading script.js into VM context...");
let scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
scriptCode += '\nglobalThis.testEnv = { openEditWordKanjiLinks, openWordEditModal, getSettings: () => currentSettings, setSettings: (s) => Object.assign(currentSettings, s), setWordsDb: (db) => { currentWordsDb = db; } };';

vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });
const testEnv = vm.runInContext("globalThis.testEnv", ctx);
console.log("✓ script.js loaded successfully!\n");

// Set up sample database
testEnv.setSettings({ activeDbGroup: 'N5', currentLesson: 'Lesson 1' });
testEnv.setWordsDb({
  'Lesson 1': [
    { japanese: 'ていきけん', english: 'commuter pass', romaji: 'teikiken', kanji: '定期券' },
    { japanese: 'よる', english: 'night', romaji: 'yoru', kanji: '夜' },
    { japanese: 'ときどき', english: 'sometimes', romaji: 'tokidoki', kanji: '時々' },
    { japanese: 'たべる', english: 'to eat', romaji: 'taberu', kanji: '食べる' },
    { japanese: 'こんばんは', english: 'good evening', romaji: 'konbanwa', kanji: '' }
  ]
});

// Test 3: Opening word edit modal for "定期券" and clicking Kanji label
console.log("Test 3: Edit word with kanji = '定期券' and click 'Kanji'");
testEnv.openWordEditModal('Lesson 1', 0);
assert.strictEqual(editKanji.value, '定期券', "editKanji input should be '定期券'");

openedUrls.length = 0;
// Trigger click on labelEditKanji
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 3, "Should open exactly 3 URLs for 定期券");
assert.deepStrictEqual(openedUrls.map(u => u.url), [
  'https://www.wanikani.com/kanji/定',
  'https://www.wanikani.com/kanji/期',
  'https://www.wanikani.com/kanji/券'
], "URLs should match exact WaniKani kanji links");
assert.strictEqual(openedUrls[0].target, '_blank', "Link must open in new tab (_blank)");
assert.strictEqual(openedUrls[1].target, '_blank', "Link must open in new tab (_blank)");
assert.strictEqual(openedUrls[2].target, '_blank', "Link must open in new tab (_blank)");
console.log("  ✓ Successfully opened 3 new tabs for 定, 期, 券!\n");

// Test 4: Single kanji word "夜"
console.log("Test 4: Single kanji word '夜'");
testEnv.openWordEditModal('Lesson 1', 1);
assert.strictEqual(editKanji.value, '夜', "editKanji input should be '夜'");

openedUrls.length = 0;
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 1, "Should open 1 URL for 夜");
assert.strictEqual(openedUrls[0].url, 'https://www.wanikani.com/kanji/夜');
assert.strictEqual(openedUrls[0].target, '_blank');
console.log("  ✓ Successfully opened new tab for 夜!\n");

// Test 5: Word with iteration mark "時々" (々 excluded)
console.log("Test 5: Word with repetition mark '時々'");
testEnv.openWordEditModal('Lesson 1', 2);
assert.strictEqual(editKanji.value, '時々');

openedUrls.length = 0;
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 1, "Should open 1 URL (excluding 々)");
assert.strictEqual(openedUrls[0].url, 'https://www.wanikani.com/kanji/時');
console.log("  ✓ Successfully opened 時 and excluded 々!\n");

// Test 6: Word with okurigana "食べる" (only kanji opened)
console.log("Test 6: Word with okurigana '食べる'");
testEnv.openWordEditModal('Lesson 1', 3);
assert.strictEqual(editKanji.value, '食べる');

openedUrls.length = 0;
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 1, "Should open 1 URL for 食");
assert.strictEqual(openedUrls[0].url, 'https://www.wanikani.com/kanji/食');
console.log("  ✓ Successfully extracted and opened 食!\n");

// Test 7: Pure kana word without kanji "こんばんは"
console.log("Test 7: Pure kana word 'こんばんは' (no kanji)");
testEnv.openWordEditModal('Lesson 1', 4);
assert.strictEqual(editKanji.value, '');

openedUrls.length = 0;
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 0, "No URLs should open for kana-only words");
console.log("  ✓ Handled kana-only word gracefully without opening invalid tabs!\n");

// Test 8: User manually edits input to another kanji compound
console.log("Test 8: User dynamically modifies input to '電車' and clicks Kanji");
editKanji.value = '電車';
openedUrls.length = 0;
labelEditKanji.dispatchEvent({ type: 'click', preventDefault: () => {} });

assert.strictEqual(openedUrls.length, 2, "Should open 2 URLs for 電車");
assert.deepStrictEqual(openedUrls.map(u => u.url), [
  'https://www.wanikani.com/kanji/電',
  'https://www.wanikani.com/kanji/車'
]);
console.log("  ✓ Dynamically updated input opens 電 and 車!\n");

console.log("🎉 ALL TESTS PASSED! Edit Word Kanji Links feature verified 100%!");
