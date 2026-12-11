const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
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
  set innerHTML(v) { this._innerHTML = String(v); this.children = []; }
  appendChild(c) { this.children.push(c); return c; }
  insertBefore(c) { this.children.push(c); return c; }
  closest() { return null; }
  addEventListener(e, fn) { (this.listeners[e] = this.listeners[e] || []).push(fn); }
  dispatchEvent(e) { (this.listeners[e.type] || []).forEach(fn => fn(e)); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  focus() {}
  select() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

function createSandbox() {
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
      speechSynthesis: { cancel: () => {}, getVoices: () => [] },
      SpeechSynthesisUtterance: function () {}
    },
    speechSynthesis: { cancel: () => {}, getVoices: () => [] },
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
  (docListeners['DOMContentLoaded'] || []).forEach(fn => fn());
  return sandbox;
}

const s = createSandbox();

console.log('🧪 Testing Points.js Comma-Separated Romaji Matching & Kanji Filter Fixes...\n');

// -------------------------------------------------------------------------
// 1. Points.js Romaji Comma-Split Matching
// -------------------------------------------------------------------------
console.log('Test 1: getPointsForWord comma-separated romaji matching');
assert(s.getPointsForWord({ japanese: 'さんか、さんかします', english: 'participate', romaji: 'sanka, sankashimasu' })?.length >= 1,
  'Should match when one comma-separated romaji piece matches Points.js');
assert(s.getPointsForWord({ japanese: 'まち', english: 'town', romaji: 'machi (town), shichouson' })?.length >= 1,
  'Should match comma-separated romaji even with parenthetical annotation');
assert.strictEqual(s.getPointsForWord({ japanese: 'にほんご', english: 'Japanese', romaji: 'nihon go' }), null,
  'Multi-word romaji containing "go" as a token must NOT false-match "go:"');
assert.strictEqual(s.getPointsForWord({ japanese: 'ばんごはん', english: 'dinner', romaji: 'ban gohan' }), null,
  'Multi-word romaji containing "ban" as a token must NOT false-match "Yoru vs Ban:"');
assert.strictEqual(s.getPointsForWord({ japanese: 'さんかします', english: 'participate', romaji: '' }), null,
  'Empty romaji must return null (strictly romaji-based)');
assert(s.getPointsForWord({ japanese: 'おきます', english: 'wake up', romaji: 'okimasu, me ga samemasu' })?.length >= 1,
  'Should match multi-word expression inside comma-separated romaji');
console.log('  ✓ Points.js romaji matching verified!\n');

// -------------------------------------------------------------------------
// 2. Kanji Filter: "お幾つ, 御幾つ" variants & Zero-Kanji Exclusion
// -------------------------------------------------------------------------
console.log('Test 2: Kanji filter treats comma-separated forms independently and excludes zero-kanji words');
const words = [
  { japanese: 'おいくつ', english: 'how old', romaji: 'oikutsu', kanji: 'お幾つ, 御幾つ' },
  { japanese: 'ありがとう', english: 'thank you', romaji: 'arigatou', kanji: '' },
  { japanese: 'おいくつ（かな）', english: 'how old', romaji: 'oikutsu', kanji: '' },
  { japanese: 'すえ', english: 'end', romaji: 'sue', kanji: '末' },
  { japanese: 'ねんまつ', english: 'year end', romaji: 'nenmatsu', kanji: '年末' }
];

// Filter with ONLY "幾" (no "御"): "お幾つ, 御幾つ" has variant "お幾つ" which uses only "幾" -> Normal!
// Pure-kana words ("ありがとう", "おいくつ（かな）") must be excluded!
const resIkuOnly = s.partitionWordsByLearnedKanjis(words, '幾');
assert.deepEqual([...resIkuOnly.normalWords.map(w => w.kanji)], ['お幾つ, 御幾つ'],
  'With "幾" only, "お幾つ, 御幾つ" must appear in Normal; pure-kana words must NOT appear');
assert.strictEqual(resIkuOnly.hardWords.length, 0);
assert.strictEqual(resIkuOnly.normalNoKanjiWords.length, 0, 'Zero-kanji words must not go to Normal');
assert.strictEqual(resIkuOnly.excludedWords.length, 4, 'Zero-kanji words + unrelated kanji words must be excluded');

// Filter with ONLY "御" (no "幾"): variant "御幾つ" contains "御" + unknown "幾" -> Hard!
const resGoOnly = s.partitionWordsByLearnedKanjis(words, '御');
assert.strictEqual(resGoOnly.normalWords.length, 0);
assert.deepEqual([...resGoOnly.hardWords.map(w => w.kanji)], ['お幾つ, 御幾つ'],
  'With "御" only, "お幾つ, 御幾つ" must appear in Hard');

// Filter with "末": zero-kanji words excluded, "末" in Normal, "年末" in Hard
const resSue = s.partitionWordsByLearnedKanjis(words, '末');
assert.deepEqual([...resSue.normalWords.map(w => w.kanji)], ['末']);
assert.deepEqual([...resSue.hardWords.map(w => w.kanji)], ['年末']);
assert.strictEqual(resSue.excludedWords.length, 3);

// getWordKanjiMeta on "お幾つ, 御幾つ" with target "幾"
const meta = s.getWordKanjiMeta(words[0], '幾');
assert.strictEqual(meta.hasTarget, true);
assert.strictEqual(meta.otherCount, 0, 'Best variant "お幾つ" has 0 other kanjis');

console.log('  ✓ Kanji filter variant handling & zero-kanji exclusion verified!\n');
console.log('🎉 ALL POINTS & KANJI FILTER TESTS PASSED!');
