const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const scriptJs = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

console.log('🧪 Starting Comprehensive Test Suite: Original Order, Priority Order, Group Stats, Picklist & Layout...\n');

// =========================================================================
// Test 1: HTML Structure, First Line Layout, Fixed Dropdown, CSS & Modals
// =========================================================================
console.log('Test 1: Verify HTML layout (.controls-first-line), Category label, modals & fixed-width CSS');
assert(indexHtml.includes('class="controls-first-line"'), '.controls-first-line wrapper must exist');
assert(indexHtml.includes('class="controls-secondary-rows"'), '.controls-secondary-rows wrapper must exist');
assert(!indexHtml.includes('Lesson / Category'), '"Lesson / Category" must be renamed to "Category"');
assert(scriptJs.includes('slice(0, 50)'), '50-char limit must be enforced in script.js');

const firstLineMatch = indexHtml.match(/<div class="controls-first-line">([\s\S]*?)<div class="controls-secondary-rows">/);
assert(firstLineMatch, 'Could not isolate .controls-first-line block');
const firstLineHtml = firstLineMatch[1];
assert(firstLineHtml.includes('id="select-lesson"'), 'First line must contain Category dropdown');
assert(firstLineHtml.includes('id="toggle-group-normal-hard"'), 'First line must contain Normal/Hard toggle');
assert(firstLineHtml.includes('id="btn-nav-prev-cat"'), 'First line must contain Previous Category button');
assert(firstLineHtml.includes('id="btn-nav-next-cat"'), 'First line must contain Next Category button');
assert(!firstLineHtml.includes('id="btn-add-category"'), 'New Category button must NOT be on first line');
assert(!firstLineHtml.includes('id="btn-rename-category"'), 'Edit/Rename Category button must NOT be on first line');
assert(!firstLineHtml.includes('id="btn-delete-category"'), 'Delete Category button must NOT be on first line');
assert(!firstLineHtml.includes('id="btn-reorder-categories"'), 'Reorder Categories button must NOT be on first line');

for (const id of [
  'btn-toggle-order', 'btn-make-original', 'btn-create-custom-order',
  'btn-open-priority-order', 'btn-show-all-counts',
  'btn-edit-show-only', 'btn-hide-category-words', 'btn-cat-sel-back',
  'modal-make-original', 'modal-priority-order', 'modal-all-counts',
  'modal-others-show-only', 'modal-hide-category-words',
  'stat-group-total', 'stat-group-completed', 'stat-group-remaining', 'stat-order-mode'
]) {
  assert(indexHtml.includes(`id="${id}"`), `index.html missing id="${id}"`);
}
assert(indexHtml.includes('id="select-copy-destination" size="7"'), 'Picklist #select-copy-destination must have size="7"');
assert(styleCss.includes('.category-fixed-select'), 'style.css must define .category-fixed-select fixed width');
assert(styleCss.includes('.all-counts-table'), 'style.css must define .all-counts-table');
console.log('  ✓ HTML layout, Category label, fixed-width CSS, and modals verified.\n');

// =========================================================================
// Helper: Full Mock DOM + VM Sandbox
// =========================================================================
class MockElement {
  constructor(tagName = 'div', id = '', closestTarget = null) {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.children = [];
    this.parentElement = null;
    this.style = { display: '', setProperty: () => {} };
    this.dataset = {};
    this.textContent = '';
    this.title = '';
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this.type = '';
    this.options = [];
    this.selectedIndex = -1;
    this._innerHTML = '';
    this.listeners = {};
    this.attrs = {};
    this._closestTarget = closestTarget;
    this.classList = {
      _classes: new Set(),
      add: (...cs) => cs.forEach(c => this.classList._classes.add(c)),
      remove: (...cs) => cs.forEach(c => this.classList._classes.delete(c)),
      contains: (c) => this.classList._classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this.classList._classes.has(c)) this.classList._classes.delete(c);
          else this.classList._classes.add(c);
        } else if (force) this.classList._classes.add(c);
        else this.classList._classes.delete(c);
      }
    };
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = String(val);
    this.textContent = this._innerHTML.replace(/<[^>]+>/g, '');
    this.children = [];
    if (this.tagName === 'SELECT') {
      this.options = [];
      this.selectedIndex = -1;
    }
  }
  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    if (this.tagName === 'SELECT' && child.tagName === 'OPTION') {
      this.options.push(child);
      if (this.selectedIndex === -1) {
        this.selectedIndex = 0;
        this.value = child.value;
      }
    }
    return child;
  }
  insertBefore(newChild, refChild) {
    newChild.parentElement = this;
    const idx = this.children.indexOf(refChild);
    if (idx >= 0) this.children.splice(idx, 0, newChild);
    else this.children.push(newChild);
    return newChild;
  }
  remove(idx) {
    if (typeof idx === 'number' && this.tagName === 'SELECT') {
      this.options.splice(idx, 1);
    }
  }
  closest(sel) {
    if (sel === '.quiz-option-group') return this._closestTarget;
    if (sel === '.vocab-card') return null;
    return null;
  }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }
  dispatchEvent(event) {
    const ev = Object.assign({ target: this, preventDefault: () => {}, stopPropagation: () => {} }, event);
    (this.listeners[ev.type] || []).forEach(fn => fn(ev));
  }
  setAttribute(k, v) { this.attrs[k] = v; this[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  click() { this.dispatchEvent({ type: 'click' }); }
  focus() {}
  select() {}
  scrollIntoView() {}
  querySelector(sel) {
    if (sel === 'input[type="checkbox"]') {
      return this.children.find(c => c.tagName === 'INPUT' && c.type === 'checkbox') || new MockElement('input');
    }
    return new MockElement('div');
  }
  querySelectorAll() { return []; }
}

function createHarness(initialStorage = {}, initialUrl = 'http://localhost/index.html') {
  const elements = new Map();
  const docListeners = {};
  const winListeners = {};
  let copiedTexts = [];
  let alerts = [];
  let currentHref = initialUrl;

  const getOrCreateElem = (id, tag = 'div') => {
    if (!elements.has(id)) {
      const closestTarget = (id === 'select-db-level' || id === 'select-db-group')
        ? new MockElement('div', id + '-wrap')
        : null;
      const el = new MockElement(tag, id, closestTarget);
      if (id.startsWith('modal-')) el.classList.add('hidden');
      elements.set(id, el);
    }
    return elements.get(id);
  };

  getOrCreateElem('select-lesson', 'select');
  getOrCreateElem('select-db-level', 'select').value = 'N5';
  getOrCreateElem('select-db-group', 'select').value = 'Lessons';
  getOrCreateElem('select-copy-destination', 'select');
  getOrCreateElem('input-make-original-count', 'input').value = '5';
  getOrCreateElem('input-new-category-name', 'input');
  getOrCreateElem('input-rename-category', 'input');
  getOrCreateElem('input-import-lesson-icl', 'textarea');
  getOrCreateElem('input-cat-sel-search', 'input');
  getOrCreateElem('btn-toggle-order', 'button');
  getOrCreateElem('btn-make-original', 'button');
  getOrCreateElem('btn-create-custom-order', 'button');
  getOrCreateElem('btn-edit-show-only', 'button');
  getOrCreateElem('btn-hide-category-words', 'button');
  getOrCreateElem('toggle-group-normal-hard', 'div');

  const urlObj = new URL(initialUrl);
  const locationMock = {
    get href() { return currentHref; },
    set href(v) { currentHref = v; },
    get search() { return new URL(currentHref).search; },
    get pathname() { return new URL(currentHref).pathname; },
    reload: () => {}
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    alert: (msg) => { alerts.push(String(msg)); },
    confirm: () => true,
    prompt: () => null,
    navigator: {
      clipboard: { writeText: async (txt) => { copiedTexts.push(txt); } }
    },
    history: {
      replaceState: (_state, _title, newUrl) => {
        if (newUrl.startsWith('?')) {
          const u = new URL(currentHref);
          currentHref = `${u.origin}${u.pathname}${newUrl}`;
        } else if (newUrl.startsWith('/')) {
          const u = new URL(currentHref);
          currentHref = `${u.origin}${newUrl}`;
        } else {
          currentHref = newUrl;
        }
      }
    },
    window: {
      innerWidth: 1200,
      location: locationMock,
      history: null,
      addEventListener: (ev, fn) => {
        if (!winListeners[ev]) winListeners[ev] = [];
        winListeners[ev].push(fn);
      },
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
        if (id.startsWith('input-')) return getOrCreateElem(id, 'input');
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
  sandbox.window.history = sandbox.history;
  sandbox.globalThis = sandbox;
  sandbox.location = locationMock;

  vm.createContext(sandbox);
  for (const file of ['Points.js', 'N5.js', 'N4.js', 'N3.js', 'N2.js', 'N1.js', 'Others.js', 'settings.js', 'script.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox);
  }
  vm.runInContext(`
    Object.assign(globalThis, { allN5Words, allN4Words, allOthersWords, allN5OriginalWords, allN4OriginalWords });
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentSettings')) {
      Object.defineProperty(globalThis, 'currentSettings', { get: () => currentSettings });
    }
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentWordsDb')) {
      Object.defineProperty(globalThis, 'currentWordsDb', { get: () => currentWordsDb });
    }
    if (!Object.getOwnPropertyDescriptor(globalThis, 'currentOriginalWordsDb')) {
      Object.defineProperty(globalThis, 'currentOriginalWordsDb', { get: () => currentOriginalWordsDb });
    }
  `, sandbox);
  (docListeners['DOMContentLoaded'] || []).forEach(fn => fn());

  return {
    sandbox,
    storage: initialStorage,
    getUrl: () => currentHref,
    getCopiedTexts: () => copiedTexts,
    getAlerts: () => alerts,
    getElem: (id) => getOrCreateElem(id),
    fireWindowEvent: (ev) => (winListeners[ev] || []).forEach(fn => fn())
  };
}

const w = (j, e, r = '', k = '') => ({
  japanese: j, english: e, romaji: r || j, kanji: k,
  category: '', mastered: false, hard: false, easy: false, tags: []
});

function switchGroup(h, level, group = null, cat = null) {
  const s = h.sandbox;
  const lvlEl = h.getElem('select-db-level');
  const grpEl = h.getElem('select-db-group');
  lvlEl.value = level;
  lvlEl.dispatchEvent({ type: 'change' });
  if (group) {
    grpEl.value = group;
    grpEl.dispatchEvent({ type: 'change' });
  }
  if (cat) {
    s.currentSettings.currentLesson = cat;
    s.syncOrderModeForCategoryNavigation(cat, null);
    s.populateLessonsDropdown();
    h.getElem('select-lesson').value = cat;
    s.saveSettings();
    s.renderCards();
  }
}

// =========================================================================
// Test 2: Empty category auto-defaults to Original Order & URL updates
// =========================================================================
console.log('Test 2: Empty category auto-defaults to Original Order, URL order=original|custom & Others stays Custom');
{
  const h = createHarness();
  const s = h.sandbox;
  const orderBtn = h.getElem('btn-toggle-order');
  const nhToggle = h.getElem('toggle-group-normal-hard');
  // All categories start empty -> Lesson 01 should auto-default to Original Order
  assert.strictEqual(s.isInOriginalOrder(), true, 'Empty Lesson 01 must default to Original Order');
  assert(orderBtn.textContent.includes('Switch to Custom Order'), 'Button must say Switch to Custom Order when in Original Order');
  assert(nhToggle.classList.contains('hidden'), 'Normal/Hard toggle must be hidden in Original Order');
  assert(h.getUrl().includes('order=original'), `Expected order=original in URL, got: ${h.getUrl()}`);

  // Switch to Others -> Others must always be Custom Order, hiding Original/MakeOriginal/CreateCustom buttons
  switchGroup(h, 'Others');
  assert.strictEqual(s.isInOriginalOrder(), false, 'Others DB must never be in Original Order');
  assert(orderBtn.classList.contains('hidden'), 'Toggle order button must be hidden in Others DB');
  assert(h.getElem('btn-make-original').classList.contains('hidden'), 'Make as Original button must be hidden in Others DB');
  assert(h.getElem('btn-edit-show-only').classList.contains('hidden') === false, 'Edit Show Only Option must be visible in Others DB');
  console.log('  ✓ Empty default, Original/Custom UI states, and Others restrictions verified.\n');
}

// =========================================================================
// Test 3: Make as Original (N=5), Isolation, Clipboard Export (current DB only)
// =========================================================================
console.log('Test 3: Make as Original (5 categories), Original/Custom isolation & DB-isolated Clipboard');
{
  const h = createHarness();
  const s = h.sandbox;
  // Populate Lesson 01..06 with Normal + Hard words in Custom Order
  s.currentWordsDb['Lesson 01'] = [w('ねこ', 'cat'), w('いぬ', 'dog')];
  s.currentWordsDb['Lesson 01 - Hard'] = [w('とり', 'bird')];
  s.currentWordsDb['Lesson 02'] = [w('みず', 'water')];
  s.currentWordsDb['Lesson 03'] = [w('ひ', 'fire')];
  s.currentWordsDb['Lesson 04'] = [w('き', 'tree')];
  s.currentWordsDb['Lesson 05'] = [w('つち', 'earth')];
  s.currentWordsDb['Lesson 06'] = [w('そら', 'sky')];
  const l6OrigLenBefore = s.currentOriginalWordsDb['Lesson 06'].length;

  switchGroup(h, 'N5', 'Lessons', 'Lesson 01');
  assert.strictEqual(s.isInOriginalOrder(), false, 'Populated Lesson 01 starts in Custom Order');
  assert(h.getUrl().includes('order=custom'), `Expected order=custom in URL, got: ${h.getUrl()}`);

  // Open Make as Original modal & confirm N = 5
  s.openMakeOriginalModal();
  h.getElem('input-make-original-count').value = '5';
  h.getElem('btn-confirm-make-original').click();

  // Verify Lesson 01..05 snapshotted (Normal + Hard merged into Original Order) and Lesson 06 untouched
  assert.strictEqual(s.currentOriginalWordsDb['Lesson 01'].length, 3, 'Lesson 01 Original Order should combine 2 Normal + 1 Hard');
  assert.deepEqual(s.currentOriginalWordsDb['Lesson 01'].map(x => x.japanese), ['ねこ', 'いぬ', 'とり']);
  assert.strictEqual(s.currentOriginalWordsDb['Lesson 02'].length, 1);
  assert.strictEqual(s.currentOriginalWordsDb['Lesson 05'].length, 1);
  assert.strictEqual(s.currentOriginalWordsDb['Lesson 06'].length, l6OrigLenBefore, 'Lesson 06 (6th category) must NOT be overwritten when N=5');

  // Toggle to Original Order -> edit/add/import affects ONLY Original Order, NOT Custom Order
  h.getElem('btn-toggle-order').click();
  assert.strictEqual(s.isInOriginalOrder(), true);
  assert(h.getUrl().includes('order=original'));

  // Simulate ICL import while in Original Order
  h.getElem('input-import-lesson-icl').value = 'やま\nmountain\nyama\n山';
  h.getElem('btn-submit-import-lesson-icl').click();
  assert.deepEqual(s.currentOriginalWordsDb['Lesson 01'].map(x => x.japanese), ['やま'], 'ICL in Original Order must update Original Order');
  assert.deepEqual(s.currentWordsDb['Lesson 01'].map(x => x.japanese), ['ねこ', 'いぬ'], 'ICL in Original Order must NOT alter Custom Order');

  // Switch back to Custom Order and mutate Custom Order -> Original Order must remain intact
  h.getElem('btn-toggle-order').click();
  assert.strictEqual(s.isInOriginalOrder(), false);
  h.getElem('input-import-lesson-icl').value = 'かわ\nriver\nkawa\n川\n\n--- hard ---\n\nうみ\nsea\numi\n海';
  h.getElem('btn-submit-import-lesson-icl').click();
  assert.deepEqual(s.currentWordsDb['Lesson 01'].map(x => x.japanese), ['かわ']);
  assert.deepEqual(s.currentWordsDb['Lesson 01 - Hard'].map(x => x.japanese), ['うみ']);
  assert.deepEqual(s.currentOriginalWordsDb['Lesson 01'].map(x => x.japanese), ['やま'], 'ICL in Custom Order must NOT alter Original Order');

  // Verify Copy Clipboard exports ONLY current N5 DB (Custom + Original), WITHOUT appSettings
  s.copySettingsToClipboard();
  const clip = h.getCopiedTexts().pop();
  assert(clip.includes('const allN5Words ='), 'Clipboard must contain current DB Custom Order');
  assert(clip.includes('const allN5OriginalWords ='), 'Clipboard must contain current DB Original Order');
  assert(!clip.includes('appSettings ='), 'Clipboard must NOT include appSettings');
  assert(!clip.includes('allN4Words ='), 'Clipboard must NOT include other DBs');
  console.log('  ✓ Make as Original (N=5), Original/Custom isolation, and DB-only clipboard verified.\n');
}

// =========================================================================
// Test 4: Priority Order Deduplication on "Create Custom Order" & Customization
// =========================================================================
console.log('Test 4: Priority Order deduplication (Create Custom Order) & Priority modal reorder');
{
  const h = createHarness();
  const s = h.sandbox;
  // Seed earlier Priority category (N5 Lessons -> Lesson 01 Normal & Hard)
  s.currentWordsDb['Lesson 01'] = [w('ねこ', 'cat')];
  s.currentWordsDb['Lesson 01 - Hard'] = [w('いぬ', 'dog')];

  // Seed N4 Lessons -> Lesson 26 Original Order containing duplicate + unique words
  s.currentOriginalWordsDb['Lesson 26'] = [
    w('ねこ', 'cat'),     // present in N5 Lessons Normal -> skip
    w('いぬ', 'dog'),     // present in N5 Lessons Hard -> skip
    w('りんご', 'apple'), // unique -> keep!
    w('とり', 'bird')     // unique -> keep!
  ];
  // Put 'とり' only in Original Order of N5 Lessons to ensure Create Custom Order checks ONLY Custom Order (Normal/Hard), NOT Original Order
  s.currentOriginalWordsDb['Lesson 02'] = [w('とり', 'bird')];

  switchGroup(h, 'N4', 'Lessons', 'Lesson 26');
  // Empty Lesson 26 starts in Original Order -> click Create Custom Order
  h.getElem('btn-create-custom-order').click();
  assert.strictEqual(s.isInOriginalOrder(), false, 'Create Custom Order should switch to Custom Order');
  assert.deepEqual(
    s.currentWordsDb['Lesson 26'].map(x => x.japanese),
    ['りんご', 'とり'],
    'Should skip words in earlier Priority Custom Order while keeping words only in Original Order'
  );
  assert.strictEqual(s.currentOriginalWordsDb['Lesson 26'].length, 4, 'Original Order must stay untouched');

  // Verify Priority Order modal renders 12 groups + Reset Default
  s.openPriorityOrderModal();
  const listEl = h.getElem('priority-order-list');
  assert.strictEqual(listEl.children.length, 12, 'Priority Order modal must list all 12 non-Others groups');
  h.getElem('btn-priority-reset-default').click();
  h.getElem('btn-save-priority-order').click();
  assert.strictEqual(s.currentSettings.priorityOrder[0], 'N5 Lessons');
  assert.strictEqual(s.currentSettings.priorityOrder[1], 'N4 Lessons');
  assert.strictEqual(s.currentSettings.priorityOrder[2], 'N5 Genki');
  console.log('  ✓ Priority Order deduplication & modal verified.\n');
}

// =========================================================================
// Test 5: Group Stats (Completed Left / Remaining Current+Right) & Show All Counts Table
// =========================================================================
console.log('Test 5: Group Total / Completed / Remaining stats & Show All Counts table');
{
  const h = createHarness();
  const s = h.sandbox;
  delete s.currentWordsDb['L5 and G5'];
  delete s.currentWordsDb['L5 and G5 - Hard'];
  s.currentWordsDb['Lesson 01'] = [w('a', '1'), w('b', '2')];           // 2
  s.currentWordsDb['Lesson 01 - Hard'] = [w('c', '3')];                  // +1 = 3
  s.currentWordsDb['Lesson 02'] = [w('d', '4'), w('e', '5'), w('f', '6')]; // 3
  s.currentWordsDb['Lesson 03'] = [w('g', '7')];                         // 1
  s.currentWordsDb['Dummy Category'] = [w('x', '10'), w('y', '11')]; // 2
  s.currentWordsDb['Dummy Category - Hard'] = [w('z', '12')];        // 1

  switchGroup(h, 'N5', 'Lessons', 'Lesson 02');
  assert.strictEqual(String(h.getElem('stat-group-total').textContent), '7', 'Group Total = 3 + 3 + 1 = 7');
  assert.strictEqual(String(h.getElem('stat-group-completed').textContent), '3', 'Completed (left of Lesson 02) = 3');
  assert.strictEqual(String(h.getElem('stat-group-remaining').textContent), '4', 'Remaining (Lesson 02 + right) = 3 + 1 = 4');

  // Test Group stats on Others too
  switchGroup(h, 'Others', null, 'Dummy Category');
  assert.strictEqual(String(h.getElem('stat-group-total').textContent), '3', 'Others Group Total = 3');
  assert.strictEqual(String(h.getElem('stat-group-completed').textContent), '0', 'Completed left of first Others cat = 0');
  assert.strictEqual(String(h.getElem('stat-group-remaining').textContent), '3', 'Remaining for Dummy Category = 3');

  // Verify Show All Counts Table HTML
  s.openAllCountsModal();
  const tableHtml = h.getElem('all-counts-table-container').innerHTML;
  assert(tableHtml.includes('N5 Lessons'), 'All Counts must include N5 Lessons');
  assert(tableHtml.includes('Total (Excluding Others)'), 'All Counts must include Total row excluding Others');
  assert(tableHtml.includes('all-counts-spacer-row'), 'All Counts must include blank spacer row before Others');
  assert(tableHtml.includes('<td>Others</td>') || tableHtml.includes('Others</td>'), 'All Counts must include Others row');
  // Total N5 Lessons = 6 Normal, 1 Hard, 7 Total; Others (2 Normal, 1 Hard, 3 Total) excluded from Total row
  assert(/<td>N5 Lessons<\/td>\s*<td[^>]*>6<\/td>\s*<td[^>]*>1<\/td>\s*<td[^>]*>7<\/td>/.test(tableHtml), `Unexpected N5 Lessons row in:\n${tableHtml}`);
  assert(/<td>Total \(Excluding Others\)<\/td>\s*<td[^>]*>6<\/td>\s*<td[^>]*>1<\/td>\s*<td[^>]*>7<\/td>/.test(tableHtml), 'Total row must exclude Others');
  assert(/<td>Others<\/td>\s*<td[^>]*>2<\/td>\s*<td[^>]*>1<\/td>\s*<td[^>]*>3<\/td>/.test(tableHtml), 'Others row must show 2 Normal, 1 Hard, 3 Total');
  console.log('  ✓ Group Completed/Remaining stats & All Counts table verified.\n');
}

// =========================================================================
// Test 6: Others "Edit Show Only Option" & Non-Others "Hide Category Words"
// =========================================================================
console.log('Test 6: Others Edit Show Only Option & Non-Others Hide Category Words');
{
  const h = createHarness();
  const s = h.sandbox;
  s.currentWordsDb['Lesson 01'] = [w('みず', 'water'), w('おちゃ', 'tea')];
  s.currentOriginalWordsDb['Lesson 02'] = [w('origonly', 'only-original')];
  s.currentWordsDb['Dummy Category'] = [w('みず', 'water'), w('おちゃ', 'tea'), w('origonly', 'only-original'), w('otheronly', 'x')];
  s.currentWordsDb['Custom List'] = [w('おちゃ', 'tea')];

  // Switch to Others -> disable "N5 Lessons" -> words in N5 Lessons Custom Order ('みず', 'おちゃ') hidden,
  // while 'origonly' (only in N5 Original Order) remains visible!
  switchGroup(h, 'Others', null, 'Dummy Category');
  let cards = s.getActiveWords().filter(word => s.isWordVisible(word));
  assert.strictEqual(cards.length, 4);

  s.currentSettings.othersHiddenGroups = ['N5 Lessons'];
  cards = s.getActiveWords().filter(word => s.isWordVisible(word));
  assert.deepEqual(
    cards.map(c => c.japanese),
    ['origonly', 'otheronly'],
    'Edit Show Only Option must hide N5 Lessons Custom Order words only (not Original Order words)'
  );

  // Switch to N5 Lessons Custom Order -> Hide Category Words hiding "Custom List" ('おちゃ')
  s.currentSettings.othersHiddenGroups = [];
  switchGroup(h, 'N5', 'Lessons', 'Lesson 01');
  assert.strictEqual(h.getElem('btn-hide-category-words').classList.contains('hidden'), false, 'Hide Category Words must be visible in non-Others Custom Order');
  s.currentSettings.hiddenOthersCategories = ['Custom List'];
  cards = s.getActiveWords().filter(word => s.isWordVisible(word));
  assert.deepEqual(cards.map(c => c.japanese), ['みず'], 'Hide Category Words must hide words present in checked Others category');

  // Switch N5 Lesson 01 to Original Order -> Hide Category Words must be hidden & NOT filter Original Order
  h.getElem('btn-toggle-order').click();
  assert.strictEqual(h.getElem('btn-hide-category-words').classList.contains('hidden'), true, 'Hide Category Words must hide in Original Order');
  console.log('  ✓ Edit Show Only Option & Hide Category Words verified.\n');
}

// =========================================================================
// Test 7: 50-Char Category Limit & Move/Copy Picklist (Default Others, Up/Down, Back Arrow)
// =========================================================================
console.log('Test 7: 50-char category truncation & Move/Copy Picklist + Back Arrow');
{
  const h = createHarness();
  const s = h.sandbox;
  delete s.currentWordsDb['L5 and G5'];
  delete s.currentWordsDb['L5 and G5 - Hard'];
  s.currentWordsDb['Lesson 01'] = [w('あさ', 'morning')];
  s.currentWordsDb['Dummy Category'] = [w('よる', 'night')];
  s.currentWordsDb['Alpha Notes'] = [];
  s.currentWordsDb['Lesson 26'] = [];

  // Test 50-char truncation via rename/new category helper
  assert.strictEqual(s.truncateCategoryName('A'.repeat(70)).length, 50, 'truncateCategoryName must clamp to 50 chars');

  switchGroup(h, 'N5', 'Lessons', 'Lesson 01');
  s.currentSettings.focusedWordIndex = 0;
  s.openCategorySelectorModal(null, 'copy');

  const dest = h.getElem('select-copy-destination');
  const scopeLabel = h.getElem('cat-sel-scope-label');
  const backBtn = h.getElem('btn-cat-sel-back');
  const searchInput = h.getElem('input-cat-sel-search');

  assert(scopeLabel.textContent.includes('Others'), `Default picklist scope must be Others, got: ${scopeLabel.textContent}`);
  assert.strictEqual(dest.options.length, 2, 'Default picklist must show the 2 Others categories');
  assert.strictEqual(dest.selectedIndex, 0);

  // Test ArrowDown navigation from search input moves selection to option 1
  searchInput.dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
  assert.strictEqual(dest.selectedIndex, 1, 'ArrowDown must move picklist selection down');
  searchInput.dispatchEvent({ type: 'keydown', key: 'ArrowUp' });
  assert.strictEqual(dest.selectedIndex, 0, 'ArrowUp must move picklist selection up');

  // Click Back Arrow -> switches picklist to Groups list -> select N4 Lessons -> shows N4 Lessons categories
  backBtn.click();
  assert(scopeLabel.textContent.includes('Select Group'), `Back arrow should show Select Group scope, got: ${scopeLabel.textContent}`);
  const n4OptIdx = dest.options.findIndex(o => o.value === 'N4 Lessons');
  assert(n4OptIdx >= 0, 'Group list must include N4 Lessons');
  dest.selectedIndex = n4OptIdx;
  dest.value = 'N4 Lessons';
  h.getElem('btn-confirm-copy').click();
  assert(scopeLabel.textContent.includes('N4 Lessons'), 'Choosing N4 Lessons group must drill into N4 Lessons categories');
  assert(dest.options.some(o => o.value === 'Lesson 26'), 'N4 Lessons picklist must include Lesson 26');

  // Confirm copy into N4 Lessons -> Lesson 26
  const l26Idx = dest.options.findIndex(o => o.value === 'Lesson 26');
  dest.selectedIndex = l26Idx;
  dest.value = 'Lesson 26';
  h.getElem('btn-confirm-copy').click();
  assert.strictEqual(s.currentWordsDb['Lesson 26'].length, 1);
  assert.strictEqual(s.currentWordsDb['Lesson 26'][0].japanese, 'あさ');
  console.log('  ✓ 50-char limit & Move/Copy Picklist + Up/Down + Back Arrow verified.\n');
}

console.log('🎉 ALL COMPREHENSIVE TESTS PASSED!');
