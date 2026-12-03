const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log("🧪 Starting Test Suite: Show Kanji Info Setting & Card Display...\n");

// 1. Verify index.html
console.log("Test 1: Verify index.html checkbox and script tags");
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(indexHtml.includes('id="chk-show-kanji-info"'), "index.html must include #chk-show-kanji-info");
assert(indexHtml.includes('../WaniKani Custom Kanji Website/kanji_to_name_map.js'), "index.html must reference kanji_to_name_map.js");
assert(indexHtml.includes('../WaniKani Custom Kanji Website/kanji to alternative map.js'), "index.html must reference kanji to alternative map.js");
const nameScriptIdx = indexHtml.indexOf('kanji_to_name_map.js');
const altScriptIdx = indexHtml.indexOf('kanji to alternative map.js');
const mainScriptIdx = indexHtml.indexOf('src="script.js"');
assert(nameScriptIdx < mainScriptIdx && altScriptIdx < mainScriptIdx, "Map scripts must load before script.js");
console.log("  ✓ index.html verified!\n");

// 2. Verify style.css
console.log("Test 2: Verify style.css rules");
const styleCss = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
assert(styleCss.includes('.card-kanji-info-list'), "style.css must style .card-kanji-info-list");
assert(styleCss.includes('.card-kanji-info-item'), "style.css must style .card-kanji-info-item");
assert(styleCss.includes('.settings-checkbox-label'), "style.css must style .settings-checkbox-label");
console.log("  ✓ style.css verified!\n");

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

  setAttribute(k, v) { this[k] = v; }
  getAttribute(k) { return this[k]; }
  removeAttribute(k) { delete this[k]; }
  focus() {}
  select() {}
  scrollIntoView() {}
  remove() {
    if (this.parentElement) {
      const idx = this.parentElement.children.indexOf(this);
      if (idx !== -1) this.parentElement.children.splice(idx, 1);
    }
  }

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
      } else if (sel.includes('[for="') && sel.includes('"]')) {
        const m = sel.match(/\[for="(.*?)"\]/);
        if (m && (node.htmlFor === m[1] || node['for'] === m[1])) results.push(node);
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

const chkShowKanjiInfo = getOrCreateElem('chk-show-kanji-info', 'input');
chkShowKanjiInfo.type = 'checkbox';
const vocabGrid = getOrCreateElem('vocab-grid', 'div');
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
  location: { search: '', hash: '' },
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
  SpeechSynthesisUtterance: win.SpeechSynthesisUtterance
});

// Load the two read-only kanji maps into context first (just like index.html)
console.log("Loading kanji maps & script.js into VM context...");
const nameMapCode = fs.readFileSync(path.join(__dirname, '..', '..', 'WaniKani Custom Kanji Website', 'kanji_to_name_map.js'), 'utf8');
const altMapCode = fs.readFileSync(path.join(__dirname, '..', '..', 'WaniKani Custom Kanji Website', 'kanji to alternative map.js'), 'utf8');
let scriptCode = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
scriptCode += '\nglobalThis.testEnv = { formatSingleKanjiInfo, renderWordKanjiInfo, renderCards, openModal, loadState, getSettings: () => currentSettings, setSettings: (s) => Object.assign(currentSettings, s), setWordsDb: (db) => { currentWordsDb = db; } };';

vm.runInContext(nameMapCode, ctx);
vm.runInContext(altMapCode, ctx);
vm.runInContext(scriptCode, ctx);
doc.dispatchEvent({ type: 'DOMContentLoaded' });
const testEnv = vm.runInContext("globalThis.testEnv", ctx);
console.log("✓ Context loaded successfully!\n");

// Test 3: formatSingleKanjiInfo formatting
console.log("Test 3: formatSingleKanjiInfo formatting");
assert.strictEqual(testEnv.formatSingleKanjiInfo("山"), "山 -> Mountain", "Mountain has no alternatives");
assert.strictEqual(testEnv.formatSingleKanjiInfo("上"), "上 -> Above (Up, Over)", "Above has alternatives Up, Over");
assert.strictEqual(testEnv.formatSingleKanjiInfo("大"), "大 -> Big (Large)", "Big has alternative Large");
assert.strictEqual(testEnv.formatSingleKanjiInfo("々"), "々 -> Repeater (Repetition, Reduplication, Iteration Mark)", "Repeater has alternatives");
console.log("  ✓ Format verified: 上 -> " + testEnv.formatSingleKanjiInfo("上"));
console.log("  ✓ Format verified: 山 -> " + testEnv.formatSingleKanjiInfo("山") + "\n");

// Setup sample words
testEnv.setSettings({
  activeDbGroup: 'N5 Lessons',
  currentLesson: 'Lesson 01',
  isHard: false,
  displayMode: 'big-english',
  showKanjiInfo: false
});
testEnv.setWordsDb({
  'Lesson 01': [
    { japanese: 'うえ', english: 'above', romaji: 'ue', kanji: '上' },
    { japanese: 'やま', english: 'mountain', romaji: 'yama', kanji: '山' },
    { japanese: 'ていきけん', english: 'commuter pass', romaji: 'teikiken', kanji: '定期券' },
    { japanese: 'ありがとう', english: 'thank you', romaji: 'arigatou', kanji: '' }
  ]
});

// Test 4: When Show Kanji Info is OFF (default)
console.log("Test 4: When Show Kanji Info is OFF");
testEnv.renderCards();
assert.strictEqual(vocabGrid.children.length, 4, "Should render 4 cards");
vocabGrid.children.forEach((card, i) => {
  assert.strictEqual(card.querySelector('.card-kanji-info-list'), null, `Card ${i} must NOT show kanji info when OFF`);
});
console.log("  ✓ No kanji info rendered when OFF!\n");

// Test 5: Turning Show Kanji Info ON via Settings checkbox
console.log("Test 5: Turning Show Kanji Info ON via #chk-show-kanji-info");
chkShowKanjiInfo.checked = true;
chkShowKanjiInfo.dispatchEvent({ type: 'change', target: chkShowKanjiInfo });

assert.strictEqual(testEnv.getSettings().showKanjiInfo, true, "currentSettings.showKanjiInfo must be true");
assert.strictEqual(win.localStorage.getItem('n5_show_kanji_info'), 'true', "localStorage must persist 'true'");
assert.strictEqual(vocabGrid.children.length, 4, "Should render 4 cards");

// Check card 0: 上
const card0Info = vocabGrid.children[0].querySelector('.card-kanji-info-list');
assert(card0Info !== null, "Card 0 (上) must have .card-kanji-info-list");
assert.strictEqual(card0Info.children.length, 1);
assert.strictEqual(card0Info.children[0].textContent, "上 -> Above (Up, Over)");
console.log("  ✓ Card 0 rendered: " + card0Info.children[0].textContent);

// Check card 1: 山
const card1Info = vocabGrid.children[1].querySelector('.card-kanji-info-list');
assert(card1Info !== null, "Card 1 (山) must have .card-kanji-info-list");
assert.strictEqual(card1Info.children.length, 1);
assert.strictEqual(card1Info.children[0].textContent, "山 -> Mountain");
console.log("  ✓ Card 1 rendered: " + card1Info.children[0].textContent);

// Check card 2: 定期券
const card2Info = vocabGrid.children[2].querySelector('.card-kanji-info-list');
assert(card2Info !== null, "Card 2 (定期券) must have .card-kanji-info-list");
assert.strictEqual(card2Info.children.length, 3, "定期券 should show 3 kanji lines");
assert.strictEqual(card2Info.children[0].textContent, testEnv.formatSingleKanjiInfo("定"));
assert.strictEqual(card2Info.children[1].textContent, testEnv.formatSingleKanjiInfo("期"));
assert.strictEqual(card2Info.children[2].textContent, testEnv.formatSingleKanjiInfo("券"));
console.log("  ✓ Card 2 rendered: " + card2Info.children.map(c => c.textContent).join(' | '));

// Check card 3: ありがとう (no kanji)
const card3Info = vocabGrid.children[3].querySelector('.card-kanji-info-list');
assert.strictEqual(card3Info, null, "Card 3 (kana-only) must NOT show empty kanji info box");
console.log("  ✓ Card 3 (kana-only) cleanly skipped!\n");

// Test 6: Turning Show Kanji Info OFF via checkbox
console.log("Test 6: Turning Show Kanji Info OFF via checkbox");
chkShowKanjiInfo.checked = false;
chkShowKanjiInfo.dispatchEvent({ type: 'change', target: chkShowKanjiInfo });

assert.strictEqual(testEnv.getSettings().showKanjiInfo, false, "currentSettings.showKanjiInfo must be false");
assert.strictEqual(win.localStorage.getItem('n5_show_kanji_info'), 'false', "localStorage must persist 'false'");
vocabGrid.children.forEach((card, i) => {
  assert.strictEqual(card.querySelector('.card-kanji-info-list'), null, `Card ${i} must hide kanji info when unchecked`);
});
console.log("  ✓ Kanji info hidden immediately when toggled OFF!\n");

// Test 7: openModal('modal-settings') syncs checkbox state
console.log("Test 7: openModal('modal-settings') syncs checkbox state");
testEnv.setSettings({ showKanjiInfo: true });
chkShowKanjiInfo.checked = false; // Simulate stale UI state
testEnv.openModal('modal-settings');
assert.strictEqual(chkShowKanjiInfo.checked, true, "openModal('modal-settings') must sync chk-show-kanji-info to currentSettings.showKanjiInfo");
console.log("  ✓ Modal open checkbox sync verified!\n");

console.log("🎉 ALL TESTS PASSED! Show Kanji Info feature verified 100%!");
