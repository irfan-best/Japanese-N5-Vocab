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
  appendChild(c) { this.children.push(c); if (this.tagName === 'SELECT' && c.tagName === 'OPTION') this.options.push(c); return c; }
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

const w = (j, e, r, k) => ({ japanese: j, english: e, romaji: r, kanji: k, tags: [] });
const { s, getEl } = createHarness();

console.log('🧪 Testing Drag-and-Drop Meaning Merge for Same (Japanese, Romaji, Kanji)...\n');

// Test 1: "cold" dragged onto "cold, flu" -> both become "cold, flu" (also updates Custom + Original Order)
s.currentSettings.activeDbGroup = 'Others';
s.currentSettings.currentLesson = 'Dummy Category';
s.currentSettings.activeOrderMode = 'custom';
s.currentSettings.manualOrderMode = 'custom';
s.currentWordsDb['Dummy Category'] = [
  w('かぜ', 'cold', 'kaze', '風邪'),
  w('かぜ', 'cold, flu', 'kaze', '風邪'),
  w('みず', 'water', 'mizu', '水')
];
s.currentWordsDb['Lesson 17'] = [w('かぜ', 'cold, flu', 'kaze', '風邪')];
s.currentOriginalWordsDb['Genki 12'] = [w('かぜ', 'cold', 'kaze', '風邪')];

s.renderCards();
const grid = getEl('vocab-grid');
const card0 = grid.children[0];
const card1 = grid.children[1];
const dragData = {};
card0.dispatchEvent({ type: 'dragstart', dataTransfer: { setData: (k, v) => { dragData[k] = String(v); } } });
card1.dispatchEvent({ type: 'drop', dataTransfer: { getData: (k) => dragData[k] } });

assert.strictEqual(s.currentWordsDb['Dummy Category'][0].english, 'cold, flu', 'Dragged word must update to "cold, flu"');
assert.strictEqual(s.currentWordsDb['Dummy Category'][1].english, 'cold, flu', 'Target word must stay "cold, flu" without duplicating "cold"');
assert.strictEqual(s.currentWordsDb['Lesson 17'][0].english, 'cold, flu', 'Custom Order Lesson must stay synced');
assert.strictEqual(s.currentOriginalWordsDb['Genki 12'][0].english, 'cold, flu', 'Original Order Genki must update to "cold, flu" too');
console.log('  ✓ Dragging "cold" onto "cold, flu" merges cleanly to "cold, flu" across both words & orders!');

// Test 2: "meaning1" dragged onto "meaning2" -> both become "meaning1, meaning2"
s.currentWordsDb['Dummy Category'] = [
  w('あう', 'meaning1', 'au', '会う'),
  w('あう', 'meaning2', 'au', '会う')
];
s.reorderWords(0, 1);
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].english, 'meaning1, meaning2');
assert.strictEqual(s.currentWordsDb['Dummy Category'][1].english, 'meaning1, meaning2');
console.log('  ✓ Dragging "meaning1" onto "meaning2" updates both to "meaning1, meaning2"!');

// Test 3: Different kanji (or romaji/japanese) does NOT merge — performs normal reorder instead
s.currentWordsDb['Dummy Category'] = [
  w('わたし', 'I', 'watashi', '私'),
  w('わたし', 'me, I', 'watashi', 'わたし')
];
s.reorderWords(0, 1);
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].kanji, 'わたし', 'Different kanji must perform normal reorder, not merge');
assert.strictEqual(s.currentWordsDb['Dummy Category'][1].english, 'I', 'English meanings must remain separate when kanji differs');
console.log('  ✓ Different kanji performs normal reorder without merging!');

// Test 4: Merging works in Original Order too
s.currentSettings.activeDbGroup = 'N5 Lessons';
s.currentSettings.currentLesson = 'Lesson 01';
s.currentSettings.activeOrderMode = 'original';
s.currentSettings.manualOrderMode = 'original';
s.currentOriginalWordsDb['Lesson 01'] = [
  w('しんぶん', 'newspaper', 'shinbun', '新聞'),
  w('しんぶん', 'paper, press', 'shinbun', '新聞')
];
s.currentWordsDb['Lesson 01'] = [w('しんぶん', 'newspaper', 'shinbun', '新聞')];
s.reorderWords(0, 1);
assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'][0].english, 'newspaper, paper, press');
assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'][1].english, 'newspaper, paper, press');
assert.strictEqual(s.currentWordsDb['Lesson 01'][0].english, 'newspaper, paper, press');
console.log('  ✓ Original Order drag-merge updates both blocks and syncs Custom Order!');

console.log('\n🎉 ALL DRAG-MERGE TESTS PASSED!');
