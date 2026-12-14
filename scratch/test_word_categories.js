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
    this.title = '';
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
  appendChild(c) { this.children.push(c); if (this.tagName === 'SELECT' && c.tagName === 'OPTION') this.options.push(c); return c; }
  insertBefore(c) { this.children.push(c); return c; }
  add(c) { return this.appendChild(c); }
  remove(i) { if (this.tagName === 'SELECT' && typeof i === 'number') this.options.splice(i, 1); }
  closest() { return null; }
  addEventListener(e, fn) { (this.listeners[e] = this.listeners[e] || []).push(fn); }
  dispatchEvent(e) { (this.listeners[e.type] || []).forEach(fn => fn(e)); }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'title') this.title = v; }
  getAttribute(k) { return this.attrs[k]; }
  focus() {}
  blur() {}
  select() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

function createHarness() {
  const elems = new Map();
  const docListeners = {};
  const storage = {};
  const getEl = (id, tag = 'div') => {
    if (!elems.has(id)) elems.set(id, new MockElement(tag, id));
    return elems.get(id);
  };
  getEl('select-lesson', 'select');
  getEl('select-db-level', 'select').value = 'N5';
  getEl('select-db-group', 'select').value = 'Lessons';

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
      getElementById: (id) => getEl(id, id.startsWith('select-') ? 'select' : 'div'),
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

console.log('🧪 Testing Word Categories Presence Across Custom & Original Order...\n');

// Test 1: Real N5 Original Order word shows its category (and copied category in Others)
const watashi = s.currentOriginalWordsDb['Lesson 01'][0];
s.currentWordsDb['Dummy Category'] = [Object.assign({}, watashi)];
s.clearAllStateCaches();

const allCats = [...s.getAllCategoriesForWord(watashi)];
assert(allCats.includes('Lesson 01'), `Expected Lesson 01 (Original Order) in getAllCategoriesForWord, got: ${JSON.stringify(allCats)}`);
assert(allCats.includes('Dummy Category'), `Expected Dummy Category in getAllCategoriesForWord, got: ${JSON.stringify(allCats)}`);

// While viewing Lesson 01, getCopiedCategoriesList includes Dummy Category and excludes currentLesson (Lesson 01)
s.currentSettings.currentLesson = 'Lesson 01';
const copiedFromL1 = [...s.getCopiedCategoriesList(watashi)];
assert(copiedFromL1.includes('Dummy Category') && !copiedFromL1.includes('Lesson 01'),
  `Expected copiedFromL1 to include Dummy Category and exclude Lesson 01, got: ${JSON.stringify(copiedFromL1)}`);

// While viewing Dummy Category, getCopiedCategoriesList shows Lesson 01 & rendered card displays category pills
s.currentSettings.activeDbGroup = 'Others';
s.currentSettings.currentLesson = 'Dummy Category';
s.renderCards();
const grid = getEl('vocab-grid');
assert.strictEqual(grid.children.length, 1);
const card = grid.children[0];
assert(card.attrs.title.includes('Lesson 01'), `Expected card title to list Lesson 01, got: ${card.attrs.title}`);
const catListEl = card.children.find(c => c.className === 'card-categories-list');
assert(catListEl, 'Card must render .card-categories-list');
const renderedNames = catListEl.children.map(tag => tag.children[0].textContent);
assert(renderedNames.includes('Lesson 01') && renderedNames.includes('Dummy Category'),
  `Rendered category pills must include both Lesson 01 and Dummy Category, got: ${JSON.stringify(renderedNames)}`);
console.log('  ✓ Card tags & tooltip show both Original Order (Lesson 01) and Custom Order (Dummy Category)');

// Test 2: isWordVisible in Others ("Edit Show Only Option") still checks Custom Order ONLY
s.currentSettings.othersHiddenGroups = ['N5 Lessons'];
// watashi is in N5 Lesson 01 ONLY in Original Order (not in Custom Order), so hiding N5 Lessons Custom Order must keep watashi visible!
assert.strictEqual(s.isWordVisible(watashi), true, 'Edit Show Only Option must check Custom Order only, ignoring Original Order');
console.log('  ✓ isWordVisible ("Edit Show Only Option") stays strictly Custom Order based');

// Test 3: Double-click category context popover lookup resolves Original Order category
const ctxPopoverData = s.getCategoryWordsContext(watashi, 'Lesson 01');
assert(ctxPopoverData && ctxPopoverData.totalWords > 0 && ctxPopoverData.targetWord.japanese === watashi.japanese,
  'getCategoryWordsContext must resolve words in Original Order categories');
console.log('  ✓ Category Sequence Preview resolves Original Order categories');

// Test 4: Matching is strictly 4-line (Japanese, English, Romaji, Kanji) so differing kanji/romaji do NOT cross-match
const genkiWatashi = { japanese: 'わたし', english: 'I', romaji: 'watashi', kanji: '私' };
const lessonWatashi = { japanese: 'わたし', english: 'I', romaji: 'watashi', kanji: 'わたし' };
const catsGenki = [...s.getAllCategoriesForWord(genkiWatashi)];
const catsLesson = [...s.getAllCategoriesForWord(lessonWatashi)];
assert(catsGenki.includes('Genki 01') && !catsGenki.includes('Lesson 01'),
  `私 variant must match Genki 01 and NOT Lesson 01, got: ${JSON.stringify(catsGenki)}`);
assert(catsLesson.includes('Lesson 01') && !catsLesson.includes('Genki 01'),
  `わたし variant must match Lesson 01 and NOT Genki 01, got: ${JSON.stringify(catsLesson)}`);
const diffRomaji = { japanese: 'わたし', english: 'I', romaji: 'watashi (diff)', kanji: 'わたし' };
assert.deepEqual([...s.getAllCategoriesForWord(diffRomaji)], [], 'Differing romaji must not match Lesson 01');
console.log('  ✓ Strictly 4-line (including Kanji & Romaji) category presence verified!');

console.log('\n🎉 ALL WORD CATEGORY PRESENCE TESTS PASSED!');
