const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.children = [];
    this.style = { display: '', setProperty: () => {} };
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
      add: (...c) => c.forEach(x => this.classList._classes.add(x)),
      remove: (...c) => c.forEach(x => this.classList._classes.delete(x)),
      contains: (x) => this.classList._classes.has(x),
      toggle: (x, f) => {
        if (f === undefined) {
          if (this.classList._classes.has(x)) this.classList._classes.delete(x);
          else this.classList._classes.add(x);
        } else if (f) this.classList._classes.add(x);
        else this.classList._classes.delete(x);
      }
    };
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = String(v); this.children = []; if (this.tagName === 'SELECT') this.options = []; }
  appendChild(c) {
    this.children.push(c);
    if (this.tagName === 'SELECT' && c.tagName === 'OPTION') this.options.push(c);
    return c;
  }
  insertBefore(c) { this.children.push(c); return c; }
  add(c) { return this.appendChild(c); }
  remove(i) { if (this.tagName === 'SELECT' && typeof i === 'number') this.options.splice(i, 1); }
  closest() { return null; }
  addEventListener(e, fn) { (this.listeners[e] = this.listeners[e] || []).push(fn); }
  dispatchEvent(e) {
    const ev = Object.assign({ target: this, preventDefault: () => {}, stopPropagation: () => {} }, e);
    (this.listeners[ev.type] || []).forEach(fn => fn(ev));
  }
  click() { this.dispatchEvent({ type: 'click' }); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  focus() {}
  blur() {}
  select() {}
  scrollIntoView() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

function createHarness() {
  const elems = new Map();
  const docListeners = {};
  const storage = {};
  const getEl = (id, tag = 'div') => {
    if (!elems.has(id)) {
      const el = new MockElement(tag, id);
      if (id === 'search-results-dropdown' || id === 'btn-clear-search') el.classList.add('hidden');
      elems.set(id, el);
    }
    return elems.get(id);
  };
  getEl('select-lesson', 'select');
  getEl('select-db-level', 'select').value = 'N5';
  getEl('select-db-group', 'select').value = 'Lessons';
  getEl('global-search-input', 'input');

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    alert: () => {},
    confirm: () => true,
    prompt: () => null,
    navigator: { clipboard: { writeText: async () => {} } },
    history: { replaceState: () => {} },
    window: {
      innerWidth: 1200,
      location: { href: 'http://localhost/', search: '', pathname: '/', reload: () => {} },
      addEventListener: () => {},
      scrollTo: () => {},
      matchMedia: () => ({ matches: false }),
      speechSynthesis: { cancel: () => {}, speak: () => {}, getVoices: () => [] },
      SpeechSynthesisUtterance: function () {}
    },
    speechSynthesis: { cancel: () => {}, speak: () => {}, getVoices: () => [] },
    SpeechSynthesisUtterance: function () {},
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    document: {
      body: new MockElement('body', 'body'),
      documentElement: new MockElement('html', 'html'),
      activeElement: null,
      getElementById: (id) => getEl(id, id.startsWith('select-') ? 'select' : (id.startsWith('global-search') ? 'input' : 'div')),
      querySelector: () => new MockElement('div'),
      querySelectorAll: () => [],
      createElement: (t) => new MockElement(t),
      addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }
    }
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const file of ['Points.js', 'N5.js', 'N4.js', 'N3.js', 'N2.js', 'N1.js', 'Others.js', 'settings.js', 'script.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox);
  }
  vm.runInContext(`
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentSettings')) Object.defineProperty(globalThis, 'currentSettings', { get: () => currentSettings });
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentWordsDb')) Object.defineProperty(globalThis, 'currentWordsDb', { get: () => currentWordsDb });
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentOriginalWordsDb')) Object.defineProperty(globalThis, 'currentOriginalWordsDb', { get: () => currentOriginalWordsDb });
  `, sandbox);
  (docListeners['DOMContentLoaded'] || []).forEach(fn => fn());
  return { s: sandbox, getEl };
}

const { s, getEl } = createHarness();
const searchInput = getEl('global-search-input');
const dropdown = getEl('search-results-dropdown');

console.log('🧪 Testing Global Search across N5 Original Order + Custom Order...\n');

// Test 1: Search from Others DB -> finds N5 Original Order words from real N5.js
s.currentSettings.activeDbGroup = 'Others';
searchInput.value = 'watashi';
searchInput.dispatchEvent({ type: 'input' });

const rows1 = dropdown.children.filter(c => c.className === 'search-result-row');
assert(rows1.length >= 1, `Expected N5 results for "watashi", got ${rows1.length}`);
assert(rows1[0].innerHTML.includes('Lesson 01') && rows1[0].innerHTML.includes('Original'), 'N5 Original Order result must show Lesson 01 and Original');
console.log('  ✓ Dropdown search finds N5 Original Order words ("watashi") from N5.js');

// Test 2: Clicking N5 Original Order result navigates to Lesson 01 in Original Order & focuses word
rows1[0].click();
assert.strictEqual(s.currentSettings.activeDbGroup, 'N5 Lessons');
assert.strictEqual(s.currentSettings.currentLesson, 'Lesson 01');
assert.strictEqual(s.isInOriginalOrder(), true, 'Must stay in Original Order for Original Order result');
assert(s.currentSettings.focusedWordIndex >= 0, 'Must focus matched word in Original Order');
console.log('  ✓ Clicking N5 Original Order result opens Lesson 01 in Original Order and focuses word');

// Test 3: Single-kanji search ("人") returns N5 Original Order matches
searchInput.value = '人';
searchInput.dispatchEvent({ type: 'input' });
const rowsKanji = dropdown.children.filter(c => c.className === 'search-result-row');
assert(rowsKanji.some(r => r.innerHTML.includes('あの人')), 'Single kanji search must find N5 Original Order match あの人');
console.log('  ✓ Single kanji dropdown search finds N5 Original Order matches ("人" -> あの人)');

// Test 4: Pressing Enter (triggerSearchResultsCategory) populates Search Results grid from N5
searchInput.value = 'ano hito';
s.triggerSearchResultsCategory();
assert.strictEqual(s.currentSettings.currentLesson, 'Search Results');
const gridWords = s.getActiveWords();
assert(gridWords.some(w => w.romaji === 'ano hito'), 'Search Results grid must contain N5 match "ano hito"');
console.log('  ✓ Search Results grid category includes N5 Original Order words');

// Test 5: Deduplication when a category ALSO has Custom Order populated with that word
const firstOrigWord = s.currentOriginalWordsDb['Lesson 01'][0];
s.currentWordsDb['Lesson 01'] = [Object.assign({}, firstOrigWord)];
searchInput.value = firstOrigWord.romaji;
searchInput.dispatchEvent({ type: 'input' });
const dedupRows = dropdown.children.filter(c => c.className === 'search-result-row' && c.innerHTML.includes('Lesson 01') && c.innerHTML.includes(firstOrigWord.romaji));
assert.strictEqual(dedupRows.length, 1, 'Should not duplicate Lesson 01 row when present in both Custom and Original Order');
assert(dedupRows[0].innerHTML.includes('Normal'), 'Custom Order entry takes precedence over duplicate Original row');
console.log('  ✓ Custom Order + Original Order deduplication verified!');

console.log('\n🎉 ALL GLOBAL SEARCH N5 TESTS PASSED!');
