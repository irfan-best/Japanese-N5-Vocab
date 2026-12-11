const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

console.log('Starting Full Cleanup Verification Test Suite...\n');

// 1. Deleted files check
console.log('Test 1: Verify deleted legacy database files & generated special verb JS files');
assert(!fs.existsSync(path.join(ROOT, 'Ultimate.js')), 'Ultimate.js must be deleted');
assert(!fs.existsSync(path.join(ROOT, 'OnlyN4AndN5.js')), 'OnlyN4AndN5.js must be deleted');
assert(!fs.existsSync(path.join(ROOT, 'words.js')), 'Legacy combined words.js must be deleted');

for (const sub of ['N4 Verbs', 'N5 Verbs']) {
  const dirPath = path.join(ROOT, '0 Verbs Data', sub);
  if (fs.existsSync(dirPath)) {
    const jsFiles = fs.readdirSync(dirPath).filter(f => f.endsWith('.js'));
    assert.strictEqual(jsFiles.length, 0, `Expected 0 .js files in ${sub}, found ${jsFiles.length}`);
  }
}
console.log('  OK: Ultimate.js, OnlyN4AndN5.js, words.js, and generated verb .js files are gone.\n');

// 2. Split DB JS files + settings.js structure check
console.log('Test 2: Verify clean N5..N1.js, Others.js (vocab only) & settings.js (settings only)');
const dbSpecs = [
  { file: 'N5.js', varName: 'allN5Words', count: 124 },
  { file: 'N4.js', varName: 'allN4Words', count: 122 },
  { file: 'N3.js', varName: 'allN3Words', count: 100 },
  { file: 'N2.js', varName: 'allN2Words', count: 100 },
  { file: 'N1.js', varName: 'allN1Words', count: 100 },
  { file: 'Others.js', varName: 'allOthersWords', count: 2 }
];

let totalKeys = 0;
for (const spec of dbSpecs) {
  const code = fs.readFileSync(path.join(ROOT, spec.file), 'utf8');
  assert(!code.includes('appSettings'), `${spec.file} must contain vocab data only, not appSettings`);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const obj = vm.runInContext(spec.varName, ctx);
  const keys = Object.keys(obj);
  assert.strictEqual(keys.length, spec.count, `${spec.file} expected ${spec.count} keys, got ${keys.length}`);
  for (const k of keys) {
    assert.strictEqual(obj[k], '', `${spec.file} key "${k}" must be empty`);
  }
  totalKeys += keys.length;
}
assert.strictEqual(totalKeys, 548, `Expected 548 total clean keys across N5..N1 + Others, got ${totalKeys}`);

const settingsCode = fs.readFileSync(path.join(ROOT, 'settings.js'), 'utf8');
const sCtx = {};
vm.createContext(sCtx);
vm.runInContext(settingsCode, sCtx);
const loadedAppSettings = vm.runInContext('appSettings', sCtx);
assert.deepStrictEqual(
  Object.keys(loadedAppSettings.lastGroupCategories),
  [
    'N5 Lessons', 'N5 Extra', 'N5 Genki',
    'N4 Lessons', 'N4 Extra', 'N4 Genki',
    'N3 Lessons', 'N3 Extra',
    'N2 Lessons', 'N2 Extra',
    'N1 Lessons', 'N1 Extra',
    'Others'
  ],
  'Unexpected lastGroupCategories keys in settings.js'
);
assert.strictEqual(loadedAppSettings.lastGroupCategories.Others, 'Dummy Category');
console.log('  OK: N5..N1.js, Others.js (548 empty keys), and settings.js verified.\n');

// 3. index.html structure check
console.log('Test 3: Verify index.html script tags, database dropdown, and active controls');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const forbiddenHtmlPatterns = [
  'words.js',
  'Ultimate.js',
  'OnlyN4AndN5.js',
  '0 Verbs Data',
  'opt-db-level-ultimate',
  'opt-db-level-only-n4-n5',
  'opt-db-group-others',
  'opt-db-group-grammer',
  'opt-db-group-grammer-others',
  'opt-db-group-listening',
  'opt-db-group-dumps',
  'opt-db-group-kanji',
  'opt-db-group-ultimate',
  'opt-db-group-only-n4-n5',
  'chk-special-verbs-n4',
  'btn-partition-category',
  'btn-quick-grammer',
  'stat-ultimate-main-item',
  'stat-ultimate-dumps-item',
  'stat-ultimate-left-item'
];
for (const pat of forbiddenHtmlPatterns) {
  assert(!indexHtml.includes(pat), `index.html must not contain "${pat}"`);
}
for (const reqId of [
  'opt-db-level-others', 'opt-db-group-lessons', 'opt-db-group-extra',
  'opt-db-group-genki', 'btn-clipboard', 'btn-copy-main-config',
  'N5.js', 'N4.js', 'N3.js', 'N2.js', 'N1.js', 'Others.js', 'settings.js'
]) {
  assert(indexHtml.includes(reqId), `index.html missing expected entry "${reqId}"`);
}
console.log('  OK: index.html has only active controls and split script tags.\n');

// 4. Runtime execution & localStorage cleanup verification
console.log('Test 4: Verify script.js loads cleanly, purges obsolete localStorage, and navigates all 13 groups');

class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.children = [];
    this.parentElement = null;
    this.style = { setProperty: () => {} };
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
    const idx = this.children.indexOf(refChild);
    if (idx === -1) this.children.push(newChild);
    else this.children.splice(idx, 0, newChild);
    return newChild;
  }
  remove(idx) {
    if (typeof idx === 'number' && this.tagName === 'SELECT') {
      this.options.splice(idx, 1);
    }
  }
  closest() { return null; }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }
  dispatchEvent(event) {
    (this.listeners[event.type] || []).forEach(fn => fn(event));
  }
  setAttribute(k, v) { this.attrs[k] = v; this[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  click() {}
  focus() {}
  select() {}
  querySelector() { return new MockElement('div'); }
  querySelectorAll() { return []; }
}

const elements = new Map();
const getOrCreateElem = (id, tag = 'div') => {
  if (!elements.has(id)) elements.set(id, new MockElement(tag, id));
  return elements.get(id);
};

getOrCreateElem('select-lesson', 'select');
getOrCreateElem('select-db-level', 'select').value = 'N5';
getOrCreateElem('select-db-group', 'select').value = 'Lessons';

const storageData = {
  ultimate_words: '{"Old": []}',
  ultimate_app_settings: '{"activeDbGroup":"Ultimate Main"}',
  ultimate_category_partitions: '{"Old":"Dumps"}',
  only_n4_n5_words: '{"Old": []}',
  only_n4_n5_app_settings: '{"activeDbGroup":"Only N4 and N5"}',
  n5_special_verbs_n4: 'true',
  n5_words: '{"Lesson 01":[{"japanese":"Old","romaji":"old","english":"old","kanji":""}]}',
  n5_app_settings: '{"activeDbGroup":"N5 Grammer","currentLesson":"Grm 01"}'
};

const docListeners = {};
const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  confirm: () => true,
  prompt: () => null,
  navigator: { clipboard: { writeText: async () => {} } },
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
    getItem: (k) => (Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null),
    setItem: (k, v) => { storageData[k] = String(v); },
    removeItem: (k) => { delete storageData[k]; }
  },
  document: {
    body: new MockElement('body', 'body'),
    documentElement: new MockElement('html', 'html'),
    activeElement: null,
    getElementById: (id) => {
      if (['chk-special-verbs-n4', 'btn-partition-category', 'btn-quick-grammer', 'stat-ultimate-main-item', 'stat-ultimate-dumps-item', 'stat-ultimate-left-item'].includes(id)) {
        return null;
      }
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

for (const deadKey of [
  'ultimate_words', 'ultimate_app_settings', 'ultimate_category_partitions',
  'only_n4_n5_words', 'only_n4_n5_app_settings', 'n5_special_verbs_n4'
]) {
  assert.strictEqual(storageData[deadKey], undefined, `Obsolete localStorage key "${deadKey}" should be removed`);
}
assert.strictEqual(storageData.n5_full_cleanup_v1, 'true', 'Cleanup marker should be set');

const runtimeState = vm.runInContext('({ currentWordsDb, currentSettings })', sandbox);

let totalWords = 0;
for (const k of Object.keys(runtimeState.currentWordsDb)) {
  totalWords += (runtimeState.currentWordsDb[k] || []).length;
}
assert.strictEqual(totalWords, 0, `Expected 0 words in currentWordsDb, found ${totalWords}`);

runtimeState.currentSettings.activeDbGroup = 'Others';
sandbox.populateLessonsDropdown();
const selectLesson = getOrCreateElem('select-lesson', 'select');
const othersOptions = selectLesson.options.map(o => o.value);
assert.deepStrictEqual(
  othersOptions,
  ['Dummy Category', 'Show All Words', 'Same Meaning', 'Same Romaji'],
  `Unexpected Others group options: ${JSON.stringify(othersOptions)}`
);

const visitedGroups = [];
for (let i = 0; i < 13; i++) {
  sandbox.navigateActiveGroup('next');
  visitedGroups.push(runtimeState.currentSettings.activeDbGroup);
}
assert.strictEqual(new Set(visitedGroups).size, 13, `Expected 13 distinct groups, got ${JSON.stringify(visitedGroups)}`);

const allCats = sandbox.getAllAppCategories();
assert(allCats.some(c => c.name === 'Dummy Category' && c.group === 'Others'), 'Dummy Category must map to Others');
assert(!allCats.some(c => /Grm|Grammer|Listening|Kanji|SP N[45]/.test(c.name)), 'Obsolete categories must not exist in getAllAppCategories()');

console.log('  OK: Runtime initialization, localStorage purge, Others ("Dummy Category"), and all 13 groups verified.\n');
console.log('ALL FULL CLEANUP TESTS PASSED!');
