const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

console.log('Starting Split Databases + Others DB + Copy Main Configuration Test Suite...\n');

// Test 1: index.html Database dropdown order and Copy Main Configuration button
console.log('Test 1: Verify #select-db-level options (N5..N1, Others) and #btn-copy-main-config');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const levelSelectMatch = indexHtml.match(/<select id="select-db-level"[\s\S]*?<\/select>/);
assert(levelSelectMatch, '#select-db-level must exist in index.html');
const levelOpts = [...levelSelectMatch[0].matchAll(/value="([^"]+)"/g)].map(m => m[1]);
assert.deepStrictEqual(levelOpts, ['N5', 'N4', 'N3', 'N2', 'N1', 'Others'], `Unexpected #select-db-level options: ${JSON.stringify(levelOpts)}`);

const groupSelectMatch = indexHtml.match(/<select id="select-db-group"[\s\S]*?<\/select>/);
assert(groupSelectMatch, '#select-db-group must exist in index.html');
const groupOpts = [...groupSelectMatch[0].matchAll(/value="([^"]+)"/g)].map(m => m[1]);
assert.deepStrictEqual(groupOpts, ['Lessons', 'Extra', 'Genki'], `Unexpected #select-db-group options: ${JSON.stringify(groupOpts)}`);

assert(indexHtml.includes('id="btn-copy-main-config"'), '#btn-copy-main-config button must exist');
assert(indexHtml.includes('Copy Main Configuration'), '#btn-copy-main-config must say Copy Main Configuration');
console.log('  OK: HTML dropdowns & Copy Main Configuration button verified.\n');

// Helper mock environment
class MockElement {
  constructor(tagName = 'div', id = '', closestTarget = null) {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.children = [];
    this.parentElement = null;
    this.style = { display: 'block', setProperty: () => {} };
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
    this._closestTarget = closestTarget;
    this.classList = {
      _classes: new Set(['hidden']),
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
    if (this.tagName === 'SELECT') this.options = [];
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
    this.children.push(newChild);
    return newChild;
  }
  remove(idx) {
    if (typeof idx === 'number' && this.tagName === 'SELECT') {
      this.options.splice(idx, 1);
    }
  }
  closest(sel) {
    if (sel === '.quiz-option-group') return this._closestTarget;
    return null;
  }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }
  dispatchEvent(event) {
    (this.listeners[event.type] || []).forEach(fn => fn(event));
  }
  setAttribute(k, v) { this.attrs[k] = v; this[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  click() { this.dispatchEvent({ type: 'click', target: this, preventDefault: () => {} }); }
  focus() {}
  select() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

function createHarness(initialStorage = {}) {
  const elements = new Map();
  const levelGroupWrapper = new MockElement('div', 'level-group-wrapper');
  const dbGroupWrapper = new MockElement('div', 'db-group-wrapper');

  const getOrCreateElem = (id, tag = 'div') => {
    if (!elements.has(id)) {
      const wrapper = id === 'select-db-level' ? levelGroupWrapper : (id === 'select-db-group' ? dbGroupWrapper : null);
      elements.set(id, new MockElement(tag, id, wrapper));
    }
    return elements.get(id);
  };

  getOrCreateElem('select-lesson', 'select');
  getOrCreateElem('select-db-level', 'select').value = 'N5';
  getOrCreateElem('select-db-group', 'select').value = 'Lessons';

  let copiedTexts = [];
  const docListeners = {};

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    confirm: () => true,
    prompt: () => null,
    navigator: {
      clipboard: {
        writeText: async (txt) => { copiedTexts.push(txt); }
      }
    },
    window: {
      innerWidth: 1200,
      location: { reload: () => {} },
      addEventListener: () => {},
      scrollTo: () => {},
      matchMedia: () => ({ matches: false }),
      speechSynthesis: { cancel: () => {}, getVoices: () => [] },
      SpeechSynthesisUtterance: function () {}
    },
    speechSynthesis: { cancel: () => {}, getVoices: () => [] },
    SpeechSynthesisUtterance: function () {},
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(initialStorage, k) ? initialStorage[k] : null),
      setItem: (k, v) => { initialStorage[k] = String(v); },
      removeItem: (k) => { delete initialStorage[k]; }
    },
    document: {
      body: new MockElement('body', 'body'),
      documentElement: new MockElement('html', 'html'),
      activeElement: null,
      getElementById: (id) => {
        if (id.startsWith('select-')) return getOrCreateElem(id, 'select');
        return getOrCreateElem(id, 'div');
      },
      querySelector: () => new MockElement('div'),
      querySelectorAll: () => [],
      createElement: (tag) => new MockElement(tag),
      addEventListener: (ev, fn) => {
        if (!docListeners[ev]) docListeners[ev] = [];
        docListeners[ev].push(fn);
      }
    }
  };
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  for (const file of ['Points.js', 'N5.js', 'N4.js', 'N3.js', 'N2.js', 'N1.js', 'Others.js', 'settings.js', 'script.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox);
  }
  (docListeners['DOMContentLoaded'] || []).forEach(fn => fn());

  return {
    sandbox,
    storage: initialStorage,
    getCopiedTexts: () => copiedTexts,
    getElem: (id) => getOrCreateElem(id),
    levelGroupWrapper,
    dbGroupWrapper
  };
}

// Test 2: Selecting Others as Database hides Database Group dropdown and activates Others
console.log('Test 2: Verify selecting "Others" in #select-db-level hides #select-db-group and switches to Others');
const h1 = createHarness({ n5_full_cleanup_v1: 'true' });
const selectLevel = h1.getElem('select-db-level');
const selectGroup = h1.getElem('select-db-group');

selectLevel.value = 'Others';
selectLevel.dispatchEvent({ type: 'change', target: selectLevel });

let state1 = vm.runInContext('({ currentWordsDb, currentSettings })', h1.sandbox);
assert.strictEqual(state1.currentSettings.activeDbGroup, 'Others');
assert.strictEqual(state1.currentSettings.currentLesson, 'Dummy Category');
assert.strictEqual(h1.dbGroupWrapper.style.display, 'none', 'Database Group wrapper must hide when Others is selected');
assert.strictEqual(h1.levelGroupWrapper.style.display, 'block', 'Database selector wrapper must stay visible');

// Switching back to N4 reveals Database Group wrapper again
selectLevel.value = 'N4';
selectGroup.value = 'Genki';
selectLevel.dispatchEvent({ type: 'change', target: selectLevel });
state1 = vm.runInContext('({ currentWordsDb, currentSettings })', h1.sandbox);
assert.strictEqual(state1.currentSettings.activeDbGroup, 'N4 Genki');
assert.strictEqual(h1.dbGroupWrapper.style.display, 'block', 'Database Group wrapper must reappear for N5..N1');
console.log('  OK: Others Database UI toggle & restoration verified.\n');

// Test 3: Per-DB persistence and isolated Copy to Clipboard vs Copy Main Configuration
console.log('Test 3: Verify per-DB saving, DB-isolated Copy to Clipboard, and Copy Main Configuration');
(async () => {
  state1.currentWordsDb['Lesson 01'].push({ japanese: 'ほん', english: 'book', romaji: 'hon', kanji: '本', tags: [] });
  state1.currentWordsDb['Genki 14'].push({ japanese: 'くるま', english: 'car', romaji: 'kuruma', kanji: '車', tags: [] });
  state1.currentWordsDb['Extra 110'].push({ japanese: 'かがく', english: 'science', romaji: 'kagaku', kanji: '科学', tags: [] });
  state1.currentWordsDb['Dummy Category'].push({ japanese: 'てすと', english: 'test', romaji: 'tesuto', kanji: '', tags: [] });
  state1.currentSettings.showKanjiInfo = true;
  state1.currentSettings.specialMode = true;

  h1.sandbox.saveWords();
  h1.sandbox.saveSettings();

  // Check per-DB storage isolation
  const n5Saved = JSON.parse(h1.storage.n5_db_words);
  const n4Saved = JSON.parse(h1.storage.n4_db_words);
  const n1Saved = JSON.parse(h1.storage.n1_db_words);
  const othersSaved = JSON.parse(h1.storage.others_db_words);

  assert(n5Saved['Lesson 01'].length === 1 && !n5Saved['Genki 14'] && !n5Saved['Dummy Category'], 'n5_db_words should only hold N5 categories');
  assert(n4Saved['Genki 14'].length === 1 && !n4Saved['Lesson 01'], 'n4_db_words should only hold N4 categories');
  assert(n1Saved['Extra 110'].length === 1 && !n1Saved['Lesson 01'], 'n1_db_words should only hold N1 categories');
  assert(othersSaved['Dummy Category'].length === 1 && !othersSaved['Lesson 01'], 'others_db_words should only hold Others categories');

  // Check Copy to Clipboard for N5
  state1.currentSettings.activeDbGroup = 'N5 Lessons';
  h1.getElem('btn-clipboard').click();
  await Promise.resolve();
  const clipN5 = h1.getCopiedTexts().pop();
  assert(clipN5.startsWith('const allN5Words = {};'), 'N5 copy must define allN5Words');
  assert(clipN5.includes('allN5Words["Lesson 01"] = `ほん\nbook\nhon\n本`;') || clipN5.includes('allN5Words["Lesson 01"]'), 'N5 copy must contain Lesson 01');
  assert(clipN5.includes('ほん'), 'N5 copy must include N5 word');
  assert(!clipN5.includes('くるま'), 'N5 copy must NOT include N4 word');
  assert(!clipN5.includes('かがく'), 'N5 copy must NOT include N1 word');
  assert(!clipN5.includes('てすと'), 'N5 copy must NOT include Others word');
  assert(!clipN5.includes('appSettings'), 'N5 copy must NOT include appSettings');

  // Evaluate copied N5 snippet cleanly as valid JS
  const n5EvalCtx = {};
  vm.createContext(n5EvalCtx);
  vm.runInContext(clipN5, n5EvalCtx);
  const n5Obj = vm.runInContext('allN5Words', n5EvalCtx);
  assert.strictEqual(Object.keys(n5Obj).length, 124, 'Copied N5 file must export all 124 N5 keys');

  // Check Copy to Clipboard for Others
  state1.currentSettings.activeDbGroup = 'Others';
  h1.getElem('btn-clipboard').click();
  await Promise.resolve();
  const clipOthers = h1.getCopiedTexts().pop();
  assert(clipOthers.startsWith('const allOthersWords = {};'), 'Others copy must define allOthersWords');
  assert(clipOthers.includes('てすと'), 'Others copy must include Dummy Category word');
  assert(!clipOthers.includes('ほん'), 'Others copy must NOT include N5 word');
  assert(!clipOthers.includes('appSettings'), 'Others copy must NOT include appSettings');

  // Check Copy Main Configuration button
  h1.getElem('btn-copy-main-config').click();
  await Promise.resolve();
  const clipMain = h1.getCopiedTexts().pop();
  assert(clipMain.startsWith('const appSettings = '), 'Copy Main Configuration must define appSettings');
  assert(clipMain.includes('"showKanjiInfo": true'), 'Main config must include showKanjiInfo');
  assert(clipMain.includes('"specialMode": true'), 'Main config must include specialMode');
  assert(!clipMain.includes('allN5Words') && !clipMain.includes('ほん'), 'Main config must NOT include vocab data');

  // Reload in a brand new harness with persisted storage and verify everything restores cleanly
  const h2 = createHarness(h1.storage);
  const state2 = vm.runInContext('({ currentWordsDb, currentSettings })', h2.sandbox);
  assert.strictEqual(state2.currentWordsDb['Lesson 01'][0].japanese, 'ほん');
  assert.strictEqual(state2.currentWordsDb['Genki 14'][0].japanese, 'くるま');
  assert.strictEqual(state2.currentWordsDb['Extra 110'][0].japanese, 'かがく');
  assert.strictEqual(state2.currentWordsDb['Dummy Category'][0].japanese, 'てすと');
  assert.strictEqual(state2.currentSettings.showKanjiInfo, true);
  assert.strictEqual(state2.currentSettings.specialMode, true);

  console.log('  OK: Per-DB saving, Copy to Clipboard per DB (vocab only), Copy Main Configuration (settings.js), and reload verified!\n');
  console.log('ALL SPLIT DATABASE TESTS PASSED!');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
