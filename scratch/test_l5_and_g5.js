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
  dispatchEvent(e) { (this.listeners[e.type] || []).forEach(fn => fn(e)); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  focus() {}
  blur() {}
  select() {}
  scrollIntoView() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

function createHarness(initialStorage = {}) {
  const elems = new Map();
  const docListeners = {};
  const storage = { ...initialStorage };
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

console.log('🧪 Testing "L5 and G5" Category in Others.js...\n');

// Test 1: Loads cleanly alongside existing localStorage.others_db_words and populates Others dropdown
const { s, getEl } = createHarness({
  others_db_words: JSON.stringify({ 'Dummy Category': [], 'Dummy Category - Hard': [] })
});

const l5g5 = s.currentWordsDb['L5 and G5'];
assert(Array.isArray(l5g5) && l5g5.length === 884, `Expected 884 parsed blocks in "L5 and G5", got ${l5g5 && l5g5.length}`);
assert(l5g5.every(w => w.japanese && w.english && w.romaji && w.kanji), 'Every parsed block must have all 4 fields populated');

s.currentSettings.activeDbGroup = 'Others';
s.currentSettings.currentLesson = 'L5 and G5';
s.populateLessonsDropdown();
s.renderCards();
const othersOpts = getEl('select-lesson').options.map(o => o.value);
assert(othersOpts.includes('L5 and G5'), 'Others category dropdown must include "L5 and G5"');
console.log('  ✓ Loaded 884 valid 4-line blocks in Others ("L5 and G5") even with existing localStorage');

// Test 2: Exact 4-line Genki matches (e.g. Genki 01 いま / なんじ / なんねんせい / はい) are excluded
const lessonExactSet = new Set();
for (let i = 1; i <= 25; i++) {
  const k = `Lesson ${String(i).padStart(2, '0')}`;
  (s.currentOriginalWordsDb[k] || []).forEach(w => {
    lessonExactSet.add(`${w.japanese.trim()}|${w.english.trim()}|${w.romaji.trim()}|${(w.kanji || '').trim()}`);
  });
}
// Check none of the exact-matching Genki-only items from Genki 01 (like いま / now / ima / 今 if exact) leaked in as standalone exact pairs
// Specifically verify a known non-exact Genki 01 item ("せんせい" | "teacher; Professor") IS immediately followed by Lesson 01 ("せんせい" | "Professor, teacher...")
const idxSensei = l5g5.findIndex(w => w.japanese === 'せんせい' && w.english === 'teacher; Professor');
assert(idxSensei >= 0, 'Genki 01 せんせい must be present');
assert.strictEqual(l5g5[idxSensei + 1].japanese, 'せんせい', 'Lesson 01 せんせい must immediately follow Genki 01 せんせい');
assert(l5g5[idxSensei + 1].english.includes('Professor, teacher'), 'Adjacent block must be Lesson 01 definition');

const idxWatashi = l5g5.findIndex(w => w.japanese === 'わたし' && w.kanji === '私');
assert(idxWatashi >= 0, 'Genki 01 わたし (私) must be present');
assert(idxWatashi > idxSensei, 'Genki order must be preserved (せんせい before わたし)');
assert.strictEqual(l5g5[idxWatashi + 1].japanese, 'わたし');
assert.strictEqual(l5g5[idxWatashi + 1].kanji, 'わたし', 'Lesson 01 わたし must immediately follow Genki 01 わたし');

// Check known false homonym excluded (Genki 01 あの / um... must NOT have あの 〜 next to it; Genki 02 あの / that... MUST)
const idxAnoFiller = l5g5.findIndex(w => w.japanese === 'あの' && w.english === 'um...');
assert(idxAnoFiller >= 0);
assert.notStrictEqual(l5g5[idxAnoFiller + 1].japanese, 'あの 〜', 'Filler あの (um...) must not pair with demonstrative あの 〜');

const idxAnoDem = l5g5.findIndex(w => w.japanese === 'あの' && w.english.includes('that ...'));
assert(idxAnoDem >= 0);
assert.strictEqual(l5g5[idxAnoDem + 1].japanese, 'あの 〜', 'Demonstrative あの must pair with Lesson 02 あの 〜');
console.log('  ✓ Genki order, non-exact exclusion, adjacent Lesson matches, and homonym filtering verified!');

// Test 3: Live filter in "L5 and G5" hides any word present (exact 4-line) in both a Lesson AND a Genki (Custom or Original Order)
s.clearAllStateCaches();
let visibleL5G5 = s.getActiveWords();
assert(visibleL5G5.some(w => w.japanese === 'わたし' && w.kanji === '私'), 'わたし (私) is visible before Lesson 01 has 私');
assert(visibleL5G5.some(w => w.japanese === 'わたし' && w.kanji === 'わたし'), 'わたし (わたし) is visible before Genki 01 has わたし');

// Simulate syncing Lesson 01 Custom Order with Genki 01's わたし (私) -> now present in BOTH Lesson and Genki!
s.currentWordsDb['Lesson 01'] = [{ japanese: 'わたし', english: 'I', romaji: 'watashi', kanji: '私' }];
s.clearAllStateCaches();
visibleL5G5 = s.getActiveWords();
assert(!visibleL5G5.some(w => w.japanese === 'わたし' && w.kanji === '私'), 'わたし (私) must be hidden in "L5 and G5" once present in both a Lesson and a Genki');
assert(visibleL5G5.some(w => w.japanese === 'わたし' && w.kanji === 'わたし'), 'Non-exact Lesson variant must stay visible');

// Simulate Original Order edit making せんせい match in both Lesson 01 Original & Genki 01 Original
s.currentOriginalWordsDb['Lesson 01'].push({ japanese: 'せんせい', english: 'teacher; Professor', romaji: 'sensei', kanji: '先生' });
s.clearAllStateCaches();
visibleL5G5 = s.getActiveWords();
assert(!visibleL5G5.some(w => w.japanese === 'せんせい' && w.english === 'teacher; Professor'), 'せんせい must hide in "L5 and G5" once present in both Lesson and Genki Original Order');

// Dummy Category in Others must NOT apply L5 and G5 hiding
s.currentWordsDb['Dummy Category'] = [{ japanese: 'わたし', english: 'I', romaji: 'watashi', kanji: '私' }];
s.currentSettings.currentLesson = 'Dummy Category';
assert.strictEqual(s.getActiveWords().length, 1, 'Dummy Category must still show its words normally');
console.log('  ✓ Live Lesson+Genki overlap filtering in "L5 and G5" verified!');

console.log('\n🎉 ALL L5 AND G5 TESTS PASSED!');
