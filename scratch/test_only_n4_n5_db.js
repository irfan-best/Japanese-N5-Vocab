const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log("🧪 Starting Test Suite: Only N4 and N5 Isolated Database...\n");

// 1. Verify OnlyN4AndN5.js
console.log("Test 1: Verify OnlyN4AndN5.js structure");
const onlyN4N5Js = fs.readFileSync(path.join(__dirname, '..', 'OnlyN4AndN5.js'), 'utf8');
assert(onlyN4N5Js.includes('allOnlyN4AndN5Words'), "OnlyN4AndN5.js must define allOnlyN4AndN5Words");
assert(onlyN4N5Js.includes('"All N5"'), "OnlyN4AndN5.js must define 'All N5'");
assert(onlyN4N5Js.includes('"All N5 - Hard"'), "OnlyN4AndN5.js must define 'All N5 - Hard'");
assert(onlyN4N5Js.includes('"All N4"'), "OnlyN4AndN5.js must define 'All N4'");
assert(onlyN4N5Js.includes('"All N4 - Hard"'), "OnlyN4AndN5.js must define 'All N4 - Hard'");
assert(onlyN4N5Js.includes('"Verbs N5"'), "OnlyN4AndN5.js must define 'Verbs N5'");
assert(onlyN4N5Js.includes('"Verbs N5 - Hard"'), "OnlyN4AndN5.js must define 'Verbs N5 - Hard'");
assert(onlyN4N5Js.includes('"Verbs N4"'), "OnlyN4AndN5.js must define 'Verbs N4'");
assert(onlyN4N5Js.includes('"Verbs N4 - Hard"'), "OnlyN4AndN5.js must define 'Verbs N4 - Hard'");
console.log("  ✓ OnlyN4AndN5.js verified!\n");

// 2. Verify index.html
console.log("Test 2: Verify index.html options and script tag");
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('id="opt-db-level-only-n4-n5"'), "index.html must include #opt-db-level-only-n4-n5");
assert(indexHtml.includes('id="opt-db-group-only-n4-n5"'), "index.html must include #opt-db-group-only-n4-n5");
assert(indexHtml.includes('src="OnlyN4AndN5.js"'), "index.html must load OnlyN4AndN5.js");
assert(indexHtml.indexOf('OnlyN4AndN5.js') < indexHtml.indexOf('src="script.js"'), "OnlyN4AndN5.js must load before script.js");
console.log("  ✓ index.html verified!\n");

// Mock DOM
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
    this.attrs = {};
    this.classList = {
      _classes: new Set(),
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
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    if (this.tagName === 'SELECT' && child.tagName === 'OPTION') {
      this.options.push(child);
      if (this.options.length === 1) this.value = child.value;
    }
    return child;
  }

  add(opt, before) {
    this.appendChild(opt);
  }

  remove(idx) {
    if (typeof idx === 'number') {
      this.options.splice(idx, 1);
      this.children.splice(idx, 1);
    } else if (this.parentElement) {
      const i = this.parentElement.children.indexOf(this);
      if (i !== -1) this.parentElement.children.splice(i, 1);
    }
  }

  insertBefore(newChild, refChild) {
    newChild.parentElement = this;
    const idx = this.children.indexOf(refChild);
    if (idx === -1) this.children.push(newChild);
    else this.children.splice(idx, 0, newChild);
    return newChild;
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

  setAttribute(k, v) { this.attrs[k] = v; this[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  removeAttribute(k) { delete this.attrs[k]; delete this[k]; }
  focus() {}
  select() {}
  scrollIntoView() {}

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

// Settings selects
const levelGroupWrap = new MockElement('div');
levelGroupWrap.className = 'quiz-option-group';
const selectDbLevel = getOrCreateElem('select-db-level', 'select');
['N5', 'N4', 'N3', 'N2', 'N1', 'Ultimate', 'Only N4 and N5'].forEach(lv => {
  const opt = getOrCreateElem(
    lv === 'Ultimate' ? 'opt-db-level-ultimate' : (lv === 'Only N4 and N5' ? 'opt-db-level-only-n4-n5' : `opt-lv-${lv}`),
    'option'
  );
  opt.value = lv;
  opt.textContent = lv;
  selectDbLevel.appendChild(opt);
});
levelGroupWrap.appendChild(selectDbLevel);

const selectDbGroup = getOrCreateElem('select-db-group', 'select');
const groupOptPairs = [
  ['opt-db-group-lessons', 'Lessons'],
  ['opt-db-group-others', 'Others'],
  ['opt-db-group-grammer', 'Grammer'],
  ['opt-db-group-grammer-others', 'Grammer Others'],
  ['opt-db-group-extra', 'Extra'],
  ['opt-db-group-listening', 'Listening'],
  ['opt-db-group-dumps', 'Dumps'],
  ['opt-db-group-genki', 'Genki'],
  ['opt-db-group-kanji', 'Kanji'],
  ['opt-db-group-ultimate', 'Ultimate'],
  ['opt-db-group-only-n4-n5', 'Only N4 and N5'],
  ['opt-db-group-main', 'Main'],
  ['opt-db-group-dump', 'Dump']
];
groupOptPairs.forEach(([id, val]) => {
  const opt = getOrCreateElem(id, 'option');
  opt.value = val;
  opt.textContent = val;
  if (val === 'Main' || val === 'Dump') opt.classList.add('hidden');
  selectDbGroup.appendChild(opt);
});

const selectLesson = getOrCreateElem('select-lesson', 'select');
const vocabGrid = getOrCreateElem('vocab-grid', 'div');
const headerTitle = getOrCreateElem('app-header-title', 'h1');
const btnPlayAll = getOrCreateElem('btn-play-all', 'button');
const playIcon = new MockElement('svg'); playIcon.className = 'play-icon';
const pauseIcon = new MockElement('svg'); pauseIcon.className = 'pause-icon';
const textSpan = new MockElement('span');
btnPlayAll.appendChild(playIcon); btnPlayAll.appendChild(pauseIcon); btnPlayAll.appendChild(textSpan);

const docListeners = {};
const doc = {
  getElementById: (id) => getOrCreateElem(id),
  querySelector: (sel) => {
    if (sel.startsWith('#')) return getOrCreateElem(sel.substring(1));
    if (sel === '.logo-area h1') return headerTitle;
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
    getItem(k) { return this.store[k] !== undefined ? this.store[k] : null; },
    setItem(k, v) { this.store[k] = String(v); },
    removeItem(k) { delete this.store[k]; },
    clear() { this.store = {}; }
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  speechSynthesis: { speak: () => {}, cancel: () => {}, getVoices: () => [] },
  SpeechSynthesisUtterance: function() {},
  location: { search: '', hash: '', href: 'file:///c:/Custom%20Documents/japanese-n5-vocab/index.html', pathname: '/index.html' },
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
  SpeechSynthesisUtterance: win.SpeechSynthesisUtterance,
  URL: URL
});

console.log("Loading OnlyN4AndN5.js & script.js into VM context...");
let scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
scriptCode += `\nglobalThis.testEnv = {
  loadState,
  saveWords,
  saveSettings,
  renderCards,
  populateLessonsDropdown,
  getLessonsForActiveGroup,
  getActiveDb,
  getAllCategoriesForWord,
  getCopiedCategoriesList,
  belongsToAnyCustomCategory,
  getAllAppCategories,
  isOnlyN4AndN5Mode,
  isUltimateMode,
  updateGroupDropdownOptionsVisibility,
  syncSettingsDropdownsFromActiveGroup,
  syncActiveGroupFromSettingsDropdowns,
  getSettings: () => currentSettings,
  getOnlyN4N5Db: () => currentOnlyN4AndN5WordsDb,
  getStandardDb: () => currentWordsDb,
  getUltimateDb: () => currentUltimateWordsDb,
  clearAllStateCaches
};`;

vm.runInContext(onlyN4N5Js, ctx);
vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });
const testEnv = vm.runInContext("globalThis.testEnv", ctx);
testEnv.loadState();
console.log("✓ Context & loadState() initialized!\n");

// Test 3: All N5 & All N4 exist cleanly in currentOnlyN4AndN5WordsDb
console.log("Test 3: Categories & Lesson Counts in Only N4 and N5 DB");
const n4n5Db = testEnv.getOnlyN4N5Db();
assert(Array.isArray(n4n5Db["All N5"]) && n4n5Db["All N5"].length > 0, "All N5 Normal must exist and be non-empty");
assert(Array.isArray(n4n5Db["All N5 - Hard"]), "All N5 Hard must exist as array");
assert(Array.isArray(n4n5Db["All N4"]) && n4n5Db["All N4"].length > 0, "All N4 Normal must exist and be non-empty");
assert(Array.isArray(n4n5Db["All N4 - Hard"]), "All N4 Hard must exist as array");
n4n5Db["Test Category"] = [];
n4n5Db["Test Category - Hard"] = [];
console.log(`  ✓ All N5 (${n4n5Db["All N5"].length} N / ${n4n5Db["All N5 - Hard"].length} H) & All N4 (${n4n5Db["All N4"].length} N / ${n4n5Db["All N4 - Hard"].length} H) verified!\n`);

// Test 4: Selecting Only N4 and N5 in Settings Dropdown shows ONLY single group
console.log("Test 4: Settings Dropdowns & Single Group Mode");
selectDbLevel.value = "Only N4 and N5";
selectDbLevel.dispatchEvent({ type: 'change', target: selectDbLevel });

assert.strictEqual(testEnv.isOnlyN4AndN5Mode(), true, "isOnlyN4AndN5Mode() must be true");
assert.strictEqual(testEnv.isUltimateMode(), false, "isUltimateMode() must be false");
assert.strictEqual(testEnv.getSettings().activeDbGroup, "Only N4 and N5", "activeDbGroup must be 'Only N4 and N5'");
assert.strictEqual(headerTitle.textContent, "Only N4 and N5", "Header title must update to 'Only N4 and N5'");
assert.strictEqual(selectDbGroup.value, "Only N4 and N5", "Group dropdown must lock to 'Only N4 and N5'");

// Check that ONLY opt-db-group-only-n4-n5 is visible among group options
const visibleGroupOpts = groupOptPairs
  .map(([id]) => getOrCreateElem(id))
  .filter(el => !el.classList.contains('hidden'))
  .map(el => el.value);
assert.deepStrictEqual(visibleGroupOpts, ["Only N4 and N5"], "Only a single group ('Only N4 and N5') should be visible when Only N4 and N5 level is active");
console.log("  ✓ Single group dropdown behavior verified:", visibleGroupOpts, "\n");

// Test 5: Isolated storage keys
console.log("Test 5: LocalStorage Isolation");
const sampleWord = { japanese: 'てすとご', english: 'isolated test word', romaji: 'tesutogo', kanji: '試験語', tags: [] };
n4n5Db["Test Category"].push(sampleWord);
testEnv.saveWords();
testEnv.saveSettings();
assert(win.localStorage.getItem('only_n4_n5_words') !== null, "Must save words to 'only_n4_n5_words'");
assert(win.localStorage.getItem('only_n4_n5_app_settings') !== null, "Must save settings to 'only_n4_n5_app_settings'");
console.log("  ✓ Isolated storage keys verified!\n");

// Test 6: Cross-category word info STRICTLY stays inside Only N4 and N5
console.log("Test 6: Word Presence Check Strict Isolation (Must NOT go outside Only N4 and N5)");
const stdDb = testEnv.getStandardDb();
const ultDb = testEnv.getUltimateDb();
stdDb["Lesson 01"] = [{ japanese: 'てすとご', english: 'isolated test word', romaji: 'tesutogo', kanji: '試験語', tags: [] }];
stdDb["N5 Extra Cat"] = [{ japanese: 'てすとご', english: 'isolated test word', romaji: 'tesutogo', kanji: '試験語', tags: [] }];
ultDb["Animals"] = [{ japanese: 'てすとご', english: 'isolated test word', romaji: 'tesutogo', kanji: '試験語', tags: [] }];

testEnv.clearAllStateCaches();
testEnv.getSettings().currentLesson = "Test Category";
testEnv.getSettings().isHard = false;
testEnv.renderCards();

// Word is ONLY in "Test Category" within Only N4 and N5 (even though it's in Standard & Ultimate)
const catsForCat = Array.from(testEnv.getAllCategoriesForWord(sampleWord));
assert.deepStrictEqual(catsForCat, ["Test Category"], "getAllCategoriesForWord must ONLY check Only N4 and N5 DB, NOT Standard or Ultimate!");

const copiedCats = Array.from(testEnv.getCopiedCategoriesList(sampleWord));
assert.deepStrictEqual(copiedCats, [], "getCopiedCategoriesList must be empty because no other category in Only N4 and N5 has this word");
assert.strictEqual(testEnv.belongsToAnyCustomCategory(sampleWord), false, "belongsToAnyCustomCategory must be false");

const card0 = vocabGrid.children[0];
assert(!card0.classList.contains('atleast-one-category'), "Card must NOT show atleast-one-category from Standard/Ultimate matches");
console.log("  ✓ Confirmed zero leakage from Standard DB or Ultimate DB!\n");

// Test 7: Now add the word to another category INSIDE Only N4 and N5
console.log("Test 7: Word present in another category WITHIN Only N4 and N5");
n4n5Db["N4 Practice"] = [{ japanese: 'てすとご', english: 'isolated test word', romaji: 'tesutogo', kanji: '試験語', tags: [] }];
n4n5Db["N4 Practice - Hard"] = [];
testEnv.clearAllStateCaches();
testEnv.populateLessonsDropdown();
testEnv.renderCards();

const catsInside = Array.from(testEnv.getAllCategoriesForWord(sampleWord));
assert.deepStrictEqual(catsInside.sort(), ["N4 Practice", "Test Category"].sort(), "Must detect both categories inside Only N4 and N5 only");

const copiedInside = Array.from(testEnv.getCopiedCategoriesList(sampleWord));
assert.deepStrictEqual(copiedInside, ["N4 Practice"], "Must show 'N4 Practice' as the other category inside Only N4 and N5");
assert.strictEqual(testEnv.belongsToAnyCustomCategory(sampleWord), true, "belongsToAnyCustomCategory must be true");

const updatedCard0 = vocabGrid.children[0];
assert(updatedCard0.classList.contains('atleast-one-category'), "Card must show atleast-one-category when present in another category of Only N4 and N5");
assert(updatedCard0.getAttribute('title').includes('N4 Practice'), "Tooltip must list 'N4 Practice'");
assert(!updatedCard0.getAttribute('title').includes('Lesson 01'), "Tooltip must NOT include Standard DB Lesson 01");
assert(!updatedCard0.getAttribute('title').includes('Animals'), "Tooltip must NOT include Ultimate DB Animals");
console.log("  ✓ Other category tag & tooltip detected strictly within Only N4 and N5:", updatedCard0.getAttribute('title').replace(/\n/g, ' '), "\n");

// Test 8: Word in Hard partition of another category inside Only N4 and N5
console.log("Test 8: Word present in Hard list of another category within Only N4 and N5");
const dogWord = { japanese: 'てすとご2', english: 'isolated hard test word', romaji: 'tesutogo2', kanji: '試験語二', tags: [] };
n4n5Db["Test Category"].push(dogWord);
n4n5Db["N5 Extra - Hard"] = [{ japanese: 'てすとご2', english: 'isolated hard test word', romaji: 'tesutogo2', kanji: '試験語二', tags: [] }];
stdDb["Lesson 02"] = [{ japanese: 'てすとご2', english: 'isolated hard test word', romaji: 'tesutogo2', kanji: '試験語二', tags: [] }];
testEnv.clearAllStateCaches();

const dogCats = Array.from(testEnv.getAllCategoriesForWord(dogWord));
assert.deepStrictEqual(dogCats.sort(), ["N5 Extra", "Test Category"].sort(), "Must detect Hard category match within Only N4 and N5 and ignore Standard Lesson 02");
console.log("  ✓ Hard list matching inside Only N4 and N5 verified!\n");

// Test 9: getAllAppCategories isolates Only N4 and N5
console.log("Test 9: getAllAppCategories isolation");
const appCats = testEnv.getAllAppCategories();
assert(appCats.every(c => c.group === "Only N4 and N5"), "All categories returned must belong to group 'Only N4 and N5'");
assert(appCats.some(c => c.name === "Test Category"), "Test Category must be included");
assert(appCats.some(c => c.name === "All N5"), "All N5 must be included");
assert(appCats.some(c => c.name === "All N4"), "All N4 must be included");
assert(appCats.some(c => c.name === "Verbs N5"), "Verbs N5 must be included");
assert(appCats.some(c => c.name === "Verbs N4"), "Verbs N4 must be included");
assert(!appCats.some(c => c.name === "Lesson 01" || c.name === "Animals"), "Must NOT include Standard or Ultimate categories");
console.log("  ✓ getAllAppCategories isolation verified!\n");

// Test 10: Verbs N5 & Verbs N4 categories exist cleanly inside Only N4 and N5 DB
console.log("Test 10: Verbs N5 & Verbs N4 presence and cross-category isolation");
assert(Array.isArray(n4n5Db["Verbs N5"]), "Verbs N5 must exist as array");
assert(Array.isArray(n4n5Db["Verbs N5 - Hard"]), "Verbs N5 - Hard must exist as array");
assert(Array.isArray(n4n5Db["Verbs N4"]), "Verbs N4 must exist as array");
assert(Array.isArray(n4n5Db["Verbs N4 - Hard"]), "Verbs N4 - Hard must exist as array");
console.log(`  ✓ Verbs N5 (${n4n5Db["Verbs N5"].length} N / ${n4n5Db["Verbs N5 - Hard"].length} H) & Verbs N4 (${n4n5Db["Verbs N4"].length} N / ${n4n5Db["Verbs N4 - Hard"].length} H) verified!\n`);

// Test 11: One-time backfill seed preserves existing cache and seeds missing keys
console.log("Test 11: One-time backfill seed on pre-existing localStorage['only_n4_n5_words']");
const staleCache = {
  "Custom User Cat": [{ japanese: "だみー", english: "dummy", romaji: "damii", kanji: "だみー", tags: [] }],
  "Custom User Cat - Hard": [],
  "All N5": n4n5Db["All N5"],
  "All N5 - Hard": n4n5Db["All N5 - Hard"],
  "All N4": n4n5Db["All N4"],
  "All N4 - Hard": n4n5Db["All N4 - Hard"]
};
win.localStorage.setItem('only_n4_n5_words', JSON.stringify(staleCache));
win.localStorage.setItem('only_n4_n5_seeded_all_n4_n5', 'true');
win.localStorage.removeItem('only_n4_n5_seeded_verbs_n4_n5');
testEnv.loadState();
const rehydratedDb = testEnv.getOnlyN4N5Db();
assert.strictEqual(rehydratedDb["Custom User Cat"][0].japanese, "だみー", "Existing user edits in Custom User Cat must be preserved");
assert.strictEqual(win.localStorage.getItem('only_n4_n5_seeded_verbs_n4_n5'), 'true', "Seed flag must be persisted");
console.log("  ✓ One-time backfill seed verified!\n");

// Test 12: Switching OUT of Only N4 and N5 to Standard (N5) and Ultimate databases works cleanly
console.log("Test 12: Switching out of Only N4 and N5 to N5 and Ultimate DBs");
selectDbLevel.value = "Only N4 and N5";
selectDbLevel.dispatchEvent({ type: 'change', target: selectDbLevel });
assert.strictEqual(testEnv.isOnlyN4AndN5Mode(), true, "Should start in Only N4 and N5 mode");

// Switch Only N4 and N5 -> N5 via JLPT Level dropdown
selectDbLevel.value = "N5";
selectDbLevel.dispatchEvent({ type: 'change', target: selectDbLevel });
assert.strictEqual(selectDbLevel.value, "N5", "selectDbLevel must stay N5 (not snap back to Only N4 and N5)");
assert.strictEqual(testEnv.isOnlyN4AndN5Mode(), false, "Must leave Only N4 and N5 mode when switching to N5");
assert.strictEqual(testEnv.isUltimateMode(), false, "Must not be in Ultimate mode when switching to N5");
assert.strictEqual(testEnv.getSettings().activeDbGroup, "N5 Lessons", "activeDbGroup must update to 'N5 Lessons'");
assert.strictEqual(selectDbGroup.value, "Lessons", "selectDbGroup must update to 'Lessons'");
assert.strictEqual(headerTitle.textContent, "N5 Vocab", "Header title must update to 'N5 Vocab'");

// Switch back into Only N4 and N5, then switch directly to Ultimate via JLPT Level dropdown
selectDbGroup.value = "Only N4 and N5";
selectDbGroup.dispatchEvent({ type: 'change', target: selectDbGroup });
assert.strictEqual(testEnv.isOnlyN4AndN5Mode(), true, "Must enter Only N4 and N5 via group dropdown");
assert.strictEqual(selectDbLevel.value, "Only N4 and N5", "selectDbLevel must sync to Only N4 and N5");

selectDbLevel.value = "Ultimate";
selectDbLevel.dispatchEvent({ type: 'change', target: selectDbLevel });
assert.strictEqual(selectDbLevel.value, "Ultimate", "selectDbLevel must stay Ultimate");
assert.strictEqual(testEnv.isOnlyN4AndN5Mode(), false, "Must leave Only N4 and N5 mode when switching to Ultimate");
assert.strictEqual(testEnv.isUltimateMode(), true, "Must enter Ultimate mode");
assert.strictEqual(testEnv.getSettings().activeDbGroup, "Ultimate Main", "activeDbGroup must update to 'Ultimate Main'");
assert.strictEqual(selectDbGroup.value, "Main", "selectDbGroup must update to 'Main'");
assert.strictEqual(headerTitle.textContent, "Ultimate", "Header title must update to 'Ultimate'");
assert.strictEqual(getOrCreateElem('opt-db-group-only-n4-n5').classList.contains('hidden'), true, "Only N4 and N5 group option must hide in Ultimate mode");
assert.strictEqual(getOrCreateElem('opt-db-group-only-n4-n5').style.display, "", "Inline display must be cleared so .hidden CSS takes effect");
console.log("  ✓ Switching Only N4 and N5 <-> N5 <-> Ultimate verified 100%!\n");

console.log("🎉 ALL TESTS PASSED! 'Only N4 and N5' Database verified 100%!");
