const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

console.log('🧪 Testing Remove Duplicates Button (4-line exact match)...\n');
assert(indexHtml.includes('id="btn-remove-duplicates"'), '#btn-remove-duplicates must exist in index.html');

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
const btn = getEl('btn-remove-duplicates');

// Test 1: Custom Order (Normal + Hard) preserves non-4-line variants and deletes exact 4-line duplicates
s.currentSettings.activeDbGroup = 'Others';
s.currentSettings.currentLesson = 'Dummy Category';
s.currentSettings.activeOrderMode = 'custom';
s.currentSettings.manualOrderMode = 'custom';
s.currentWordsDb['Dummy Category'] = [
  w('わたし', 'I', 'watashi', '私'),        // 0: keep
  w('わたし', 'I', 'watashi', 'わたし'),    // 1: different kanji -> keep!
  w('わた し'.replace(/\s/g,''), 'I', 'watashi', '私'), // 2: exact 4-line dup of #0 -> delete!
  w('せんせい', 'teacher', 'sensei', '先生') // 3: keep
];
s.currentWordsDb['Dummy Category - Hard'] = [
  w('せんせい', 'teacher', 'sensei', '先生'), // exact 4-line dup of Normal -> delete!
  w('みず', 'water', 'mizu', '水'),           // keep
  w('みず', 'water', 'mizu', '水')            // dup inside Hard -> delete!
];

btn.click();

assert.deepEqual(
  s.currentWordsDb['Dummy Category'].map(x => `${x.japanese}|${x.kanji}`),
  ['わたし|私', 'わたし|わたし', 'せんせい|先生'],
  'Custom Normal must delete only exact 4-line duplicate and preserve differing kanji variant'
);
assert.deepEqual(
  s.currentWordsDb['Dummy Category - Hard'].map(x => x.japanese),
  ['みず'],
  'Custom Hard must delete duplicates of Normal and within Hard'
);
console.log('  ✓ Custom Order (Normal + Hard) 4-line deduplication verified!');

// Test 2: Original Order deduplication affects ONLY Original Order
s.currentSettings.activeDbGroup = 'N5 Lessons';
s.currentSettings.currentLesson = 'Lesson 01';
s.currentSettings.activeOrderMode = 'original';
s.currentSettings.manualOrderMode = 'original';
s.currentWordsDb['Lesson 01'] = [w('keep', 'keep', 'keep', 'keep'), w('keep', 'keep', 'keep', 'keep')];
s.currentOriginalWordsDb['Lesson 01'] = [
  w('あさ', 'morning', 'asa', '朝'),
  w('あさ', 'morning', 'asa (diff romaji)', '朝'), // differs on line 3 -> keep!
  w('あさ', 'morning', 'asa', '朝'),              // exact 4-line dup -> delete!
  w('よる', 'night', 'yoru', '夜')
];

btn.click();

assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'].length, 3, 'Original Order must keep 3 (1 exact duplicate removed)');
assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'][1].romaji, 'asa (diff romaji)', 'Differs on 3rd line -> preserved');
assert.strictEqual(s.currentWordsDb['Lesson 01'].length, 2, 'Custom Order must remain untouched when removing duplicates in Original Order');
console.log('  ✓ Original Order 4-line deduplication & isolation verified!');

console.log('\n🎉 ALL REMOVE DUPLICATES TESTS PASSED!');
