const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

console.log('🧪 Testing Sync Word in Edit Word Modal...\n');

// 1. Verify HTML & CSS placement
console.log('Test 1: Verify Sync Word button & container in #modal-edit-word');
const editModalHtml = indexHtml.match(/<div id="modal-edit-word"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
assert(editModalHtml, 'Could not isolate #modal-edit-word block');
assert(editModalHtml[0].includes('id="btn-sync-word"'), '#btn-sync-word must exist in Edit Word modal');
assert(editModalHtml[0].includes('id="btn-save-word"'), '#btn-save-word must exist in Edit Word modal');
assert(editModalHtml[0].includes('id="edit-sync-word-search"'), '#edit-sync-word-search input must exist');
assert(editModalHtml[0].includes('id="edit-sync-word-dropdown"'), '#edit-sync-word-dropdown must exist');
assert(styleCss.includes('.sync-word-results-list'), 'style.css must define .sync-word-results-list');
console.log('  ✓ HTML and CSS structure verified!\n');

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
  querySelectorAll(sel) {
    if (sel === '.search-result-row') return this.children.filter(c => c.className === 'search-result-row');
    return [];
  }
}

function createHarness() {
  const elems = new Map();
  const docListeners = {};
  const storage = {};
  const getEl = (id, tag = 'div') => {
    if (!elems.has(id)) {
      const el = new MockElement(tag, id);
      if (id.startsWith('modal-') || id === 'edit-sync-word-container' || id === 'edit-sync-word-dropdown') {
        el.classList.add('hidden');
      }
      elems.set(id, el);
    }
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
      getElementById: (id) => {
        if (id.startsWith('select-')) return getEl(id, 'select');
        if (id.startsWith('edit-word-') || id === 'edit-sync-word-search') return getEl(id, 'input');
        return getEl(id, 'div');
      },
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

// Prepare Others word to edit + search targets across Original Order (N5 Lesson 01) and Custom Order (N4 Lesson 26)
delete s.currentWordsDb['L5 and G5'];
delete s.currentWordsDb['L5 and G5 - Hard'];
s.currentSettings.activeDbGroup = 'Others';
s.currentSettings.currentLesson = 'Dummy Category';
s.currentWordsDb['Dummy Category'] = [
  { japanese: 'かり', english: 'temp', romaji: 'kari', kanji: '仮', tags: ['my-tag'] }
];
s.currentWordsDb['Lesson 26'] = [
  { japanese: 'あの ひと', english: 'that person', romaji: 'ano hito alt', kanji: 'あの人 (N4)' }
];

// Open Edit modal for word index 0 in Dummy Category
s.openWordEditModal('Dummy Category', 0);

const syncBtn = getEl('btn-sync-word');
const syncContainer = getEl('edit-sync-word-container');
const syncInput = getEl('edit-sync-word-search');
const syncDropdown = getEl('edit-sync-word-dropdown');

assert(syncContainer.classList.contains('hidden'), 'Sync container must start hidden on Edit modal open');

// Test 2: Clicking Sync Word reveals search input, searches everywhere, and Enter without arrow selects FIRST result
console.log('Test 2: Sync Word search + Enter with no arrow selection applies first result (all 4 fields)');
syncBtn.click();
assert(!syncContainer.classList.contains('hidden'), 'Clicking Sync Word must show search container');

syncInput.value = 'watashi';
syncInput.dispatchEvent({ type: 'input' });
const rows1 = syncDropdown.querySelectorAll('.search-result-row');
assert(rows1.length >= 1, 'Search for "watashi" must find word in N5 Original Order');

let modalEnterStopped = false;
syncInput.dispatchEvent({
  type: 'keydown',
  key: 'Enter',
  stopPropagation: () => { modalEnterStopped = true; }
});
assert(modalEnterStopped, 'Enter on Sync search must stopPropagation so Save Changes does not prematurely fire');
assert.strictEqual(getEl('edit-word-japanese').value, 'わたし');
assert.strictEqual(getEl('edit-word-english').value, 'I');
assert.strictEqual(getEl('edit-word-romaji').value, 'watashi');
assert.strictEqual(getEl('edit-word-kanji').value, 'わたし');
assert.strictEqual(getEl('edit-word-tags').value, 'my-tag', 'Existing tags should stay preserved');
assert(syncContainer.classList.contains('hidden'), 'Sync panel closes after applying selection');
console.log('  ✓ First-result Enter sync updated all 4 lines cleanly!');

// Test 3: ArrowDown / ArrowUp selection changes which result is synced on Enter
console.log('Test 3: ArrowDown / ArrowUp changes selected option and syncs chosen option on Enter');
syncBtn.click();
syncInput.value = 'ano hito';
syncInput.dispatchEvent({ type: 'input' });
const rows2 = syncDropdown.querySelectorAll('.search-result-row');
assert(rows2.length >= 2, `Expected >=2 results for "ano hito" (N4 Custom + N5 Original), got ${rows2.length}`);

// Press ArrowDown twice -> selects index 1 (2nd item), then ArrowUp -> index 0, ArrowDown -> index 1
syncInput.dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
assert(rows2[0].classList.contains('selected'), 'First ArrowDown highlights row 0');
syncInput.dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
assert(!rows2[0].classList.contains('selected') && rows2[1].classList.contains('selected'), 'Second ArrowDown moves highlight to row 1');
syncInput.dispatchEvent({ type: 'keydown', key: 'ArrowUp' });
assert(rows2[0].classList.contains('selected'), 'ArrowUp moves highlight back to row 0');
syncInput.dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
assert(rows2[1].classList.contains('selected'), 'ArrowDown moves highlight to row 1');

syncInput.dispatchEvent({ type: 'keydown', key: 'Enter' });
const secondText = rows2[1].innerHTML;
const expectedIsN5Orig = secondText.includes('Lesson 01');
if (expectedIsN5Orig) {
  assert.strictEqual(getEl('edit-word-kanji').value, 'あの人');
} else {
  assert.strictEqual(getEl('edit-word-kanji').value, 'あの人 (N4)');
}
console.log('  ✓ ArrowDown / ArrowUp selection and Enter sync verified!');

// Test 4: Clicking a dropdown row directly syncs all 4 fields & Save Changes persists synced word
console.log('Test 4: Clicking a dropdown row syncs all 4 fields & Save Changes saves word');
syncBtn.click();
syncInput.value = 'anata';
syncInput.dispatchEvent({ type: 'input' });
const rows3 = syncDropdown.querySelectorAll('.search-result-row');
assert(rows3.length >= 1, 'Expected match for "anata"');
rows3[0].click();

assert.strictEqual(getEl('edit-word-japanese').value, 'あなた');
assert.strictEqual(getEl('edit-word-english').value, 'you');
assert.strictEqual(getEl('edit-word-romaji').value, 'anata');
assert.strictEqual(getEl('edit-word-kanji').value, 'あなた');

getEl('btn-save-word').click();
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].japanese, 'あなた');
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].english, 'you');
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].romaji, 'anata');
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].kanji, 'あなた');
console.log('  ✓ Click sync & Save Changes persistence verified!');

// Test 5: Editing a word in Custom Order ALSO updates Original Order, and vice versa
console.log('Test 5: Bilateral Custom Order <-> Original Order update on Save Changes');
s.currentSettings.activeDbGroup = 'N5 Lessons';
s.currentSettings.currentLesson = 'Lesson 01';
s.currentWordsDb['Lesson 01'] = [
  { japanese: 'ねこ', english: 'cat', romaji: 'neko', kanji: '猫', tags: [] }
];
s.currentWordsDb['Dummy Category'] = [
  { japanese: 'ねこ', english: 'cat', romaji: 'neko', kanji: '猫', tags: [] }
];
s.currentOriginalWordsDb['Lesson 01'] = [
  { japanese: 'ねこ', english: 'cat', romaji: 'neko', kanji: '猫', tags: [] }
];
s.currentOriginalWordsDb['Lesson 02'] = [
  { japanese: 'ねこ', english: 'cat', romaji: 'neko', kanji: '猫', tags: [] }
];

// 5a. Edit in Custom Order -> updates both Custom Order AND Original Order
s.currentSettings.activeOrderMode = 'custom';
s.currentSettings.manualOrderMode = 'custom';
s.openWordEditModal('Lesson 01', 0);
getEl('edit-word-english').value = 'kitten, cat';
getEl('edit-word-kanji').value = '猫 (edited)';
getEl('edit-word-tags').value = 'animal';
getEl('btn-save-word').click();

assert.strictEqual(s.currentWordsDb['Lesson 01'][0].english, 'kitten, cat');
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].english, 'kitten, cat');
assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'][0].english, 'kitten, cat', 'Edit in Custom Order must update Original Order');
assert.strictEqual(s.currentOriginalWordsDb['Lesson 02'][0].kanji, '猫 (edited)', 'Edit in Custom Order must update matching word in other Original Order categories');
assert.deepEqual([...s.currentOriginalWordsDb['Lesson 01'][0].tags], ['animal']);

// 5b. Edit in Original Order -> updates both Original Order AND Custom Order
s.currentSettings.activeOrderMode = 'original';
s.currentSettings.manualOrderMode = 'original';
s.openWordEditModal('Lesson 01', 0);
getEl('edit-word-japanese').value = 'こねこ';
getEl('edit-word-romaji').value = 'koneko';
getEl('edit-word-english').value = 'kitten';
getEl('edit-word-kanji').value = '子猫';
getEl('btn-save-word').click();

assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'][0].japanese, 'こねこ');
assert.strictEqual(s.currentOriginalWordsDb['Lesson 02'][0].kanji, '子猫');
assert.strictEqual(s.currentWordsDb['Lesson 01'][0].japanese, 'こねこ', 'Edit in Original Order must update Custom Order');
assert.strictEqual(s.currentWordsDb['Dummy Category'][0].romaji, 'koneko', 'Edit in Original Order must update Custom Order across categories');
console.log('  ✓ Bilateral Custom <-> Original Order updates verified!');

console.log('\n🎉 ALL SYNC WORD TESTS PASSED!');
