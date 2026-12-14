// ==========================================================================
// STATE MANAGEMENT & CONSTANTS
// ==========================================================================

const DEFAULT_PRIORITY_ORDER = [
  "N5 Lessons",
  "N4 Lessons",
  "N5 Genki",
  "N4 Genki",
  "N5 Extra",
  "N4 Extra",
  "N3 Lessons",
  "N3 Extra",
  "N2 Lessons",
  "N2 Extra",
  "N1 Lessons",
  "N1 Extra"
];

const DEFAULT_SETTINGS = {
  flagCounts: {}, // Format: "Japanese::English": count
  currentLesson: "Lesson 01",
  isHard: false,
  displayMode: "big-english",
  customDisplayConfig: {
    lineCount: 3,
    lines: ["english", "japanese", "romaji", "kanji"],
    bigText: "line1"
  },
  readingGap: "0",
  quizMode: "quiz1",
  quizOrder: "random",
  revealRomaji: false,
  focusedWordIndex: -1,
  selectedWordIndices: [],
  isSelectionModeActive: false,
  activeTagFilter: "",
  customCategories: [],
  groupCustomCategories: {},
  similarWordGroups: [],
  hiddenCategories: [],
  othersHiddenSourceGroups: [],
  othersHiddenLevels: [],
  othersHiddenGroups: [],
  hiddenOthersCategories: [],
  priorityOrder: [...DEFAULT_PRIORITY_ORDER],
  activeOrderMode: "custom",
  lastDestCategory: "",
  activeDbGroup: "N5 Lessons",
  showCategoryModeActive: true,
  showKanjiInfo: false,
  specialMode: false,
  customCategoryOrders: {},
  multiCategoryConfig: null,
  lastGroupCategories: {
    "N5 Lessons": "Lesson 01",
    "N5 Extra": "Extra 01",
    "N5 Genki": "Genki 01",
    "N4 Lessons": "Lesson 26",
    "N4 Extra": "Extra 26",
    "N4 Genki": "Genki 13",
    "N3 Lessons": "Lesson 51",
    "N3 Extra": "Extra 51",
    "N2 Lessons": "Lesson 76",
    "N2 Extra": "Extra 76",
    "N1 Lessons": "Lesson 101",
    "N1 Extra": "Extra 101",
    "Others": "Dummy Category"
  }
};

// Main Runtime State Variables
let currentSettings = { ...DEFAULT_SETTINGS };
let currentWordsDb = {}; // Combined Custom Order runtime vocab DB merged from N5..N1 & Others
let currentOriginalWordsDb = {}; // Combined Original Order vocab DB merged from N5..N1

const DB_CONFIGS = [
  { id: 'N5', varName: 'allN5Words', storageKey: 'n5_db_words', origVarName: 'allN5OriginalWords', origStorageKey: 'n5_db_original_words', fileName: 'N5.js', getDefaultObj: () => (typeof allN5Words !== 'undefined' ? allN5Words : null), getOrigDefaultObj: () => (typeof allN5OriginalWords !== 'undefined' ? allN5OriginalWords : null) },
  { id: 'N4', varName: 'allN4Words', storageKey: 'n4_db_words', origVarName: 'allN4OriginalWords', origStorageKey: 'n4_db_original_words', fileName: 'N4.js', getDefaultObj: () => (typeof allN4Words !== 'undefined' ? allN4Words : null), getOrigDefaultObj: () => (typeof allN4OriginalWords !== 'undefined' ? allN4OriginalWords : null) },
  { id: 'N3', varName: 'allN3Words', storageKey: 'n3_db_words', origVarName: 'allN3OriginalWords', origStorageKey: 'n3_db_original_words', fileName: 'N3.js', getDefaultObj: () => (typeof allN3Words !== 'undefined' ? allN3Words : null), getOrigDefaultObj: () => (typeof allN3OriginalWords !== 'undefined' ? allN3OriginalWords : null) },
  { id: 'N2', varName: 'allN2Words', storageKey: 'n2_db_words', origVarName: 'allN2OriginalWords', origStorageKey: 'n2_db_original_words', fileName: 'N2.js', getDefaultObj: () => (typeof allN2Words !== 'undefined' ? allN2Words : null), getOrigDefaultObj: () => (typeof allN2OriginalWords !== 'undefined' ? allN2OriginalWords : null) },
  { id: 'N1', varName: 'allN1Words', storageKey: 'n1_db_words', origVarName: 'allN1OriginalWords', origStorageKey: 'n1_db_original_words', fileName: 'N1.js', getDefaultObj: () => (typeof allN1Words !== 'undefined' ? allN1Words : null), getOrigDefaultObj: () => (typeof allN1OriginalWords !== 'undefined' ? allN1OriginalWords : null) },
  { id: 'Others', varName: 'allOthersWords', storageKey: 'others_db_words', origVarName: null, origStorageKey: null, fileName: 'Others.js', getDefaultObj: () => (typeof allOthersWords !== 'undefined' ? allOthersWords : null), getOrigDefaultObj: () => null }
];

function getPriorityOrder() {
  const saved = Array.isArray(currentSettings.priorityOrder) ? currentSettings.priorityOrder : [];
  const validSet = new Set(DEFAULT_PRIORITY_ORDER);
  const result = [];
  saved.forEach(g => {
    if (validSet.has(g) && !result.includes(g)) result.push(g);
  });
  DEFAULT_PRIORITY_ORDER.forEach(g => {
    if (!result.includes(g)) result.push(g);
  });
  return result;
}

function isOriginalOrderSupported(groupOverride = null, catOverride = null) {
  const grp = groupOverride || currentSettings.activeDbGroup || "N5 Lessons";
  if (grp === "Others" || grp.endsWith("Others")) return false;
  if (catOverride) {
    const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
    if (reserved.includes(catOverride) || catOverride.startsWith("Search Results")) return false;
    const catGrp = determineGroupForCategory(catOverride);
    if (catGrp === "Others" || catGrp.endsWith("Others")) return false;
  }
  return true;
}

function isInOriginalOrder() {
  const cur = currentSettings.currentLesson || "";
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  if (!cur || reserved.includes(cur) || cur.startsWith("Search Results")) return false;
  if (!isOriginalOrderSupported(currentSettings.activeDbGroup, cur)) return false;
  if (currentSettings.activeOrderMode !== 'original') return false;
  // If Custom Order was populated dynamically (without explicit manual Original toggle) while Original Order is still blank, auto-resolve to Custom Order
  if (currentSettings.manualOrderMode !== 'original') {
    const origLen = Array.isArray(currentOriginalWordsDb[cur]) ? currentOriginalWordsDb[cur].length : 0;
    if (origLen === 0 && !isCategoryCustomOrderEmpty(cur)) {
      currentSettings.activeOrderMode = 'custom';
      return false;
    }
  }
  return true;
}

function isCategoryCustomOrderEmpty(catName) {
  if (!catName) return true;
  const normLen = Array.isArray(currentWordsDb[catName]) ? currentWordsDb[catName].length : 0;
  const hardLen = Array.isArray(currentWordsDb[catName + " - Hard"]) ? currentWordsDb[catName + " - Hard"].length : 0;
  return (normLen + hardLen) === 0;
}

function syncOrderModeForCategoryNavigation(catName, explicitOrder = null) {
  if (!isOriginalOrderSupported(currentSettings.activeDbGroup, catName)) {
    currentSettings.activeOrderMode = 'custom';
    return;
  }
  if (explicitOrder === 'original' || explicitOrder === 'custom') {
    currentSettings.activeOrderMode = explicitOrder;
    return;
  }
  if (isCategoryCustomOrderEmpty(catName)) {
    currentSettings.activeOrderMode = 'original';
  } else {
    currentSettings.activeOrderMode = (currentSettings.manualOrderMode === 'original') ? 'original' : 'custom';
  }
}

function truncateCategoryName(name) {
  return String(name || "").trim().slice(0, 50);
}

function getActiveDatabaseId() {
  const group = currentSettings.activeDbGroup || "N5 Lessons";
  if (group === "Others" || group.endsWith("Others")) return "Others";
  const prefix = group.split(" ")[0];
  if (DB_CONFIGS.some(cfg => cfg.id === prefix)) return prefix;
  return "N5";
}

function getDatabaseForCategory(catName) {
  const group = determineGroupForCategory(catName || "");
  if (group === "Others" || group.endsWith("Others")) return "Others";
  const prefix = group.split(" ")[0];
  if (DB_CONFIGS.some(cfg => cfg.id === prefix)) return prefix;
  return "Others";
}

function isUltimateMode() {
  return false;
}

function isOnlyN4AndN5Mode() {
  return false;
}

function getActiveDb() {
  return currentWordsDb;
}

// Category Navigation History (Chrome-style Alt+Left / Alt+Right / Alt+J)
let categoryNavHistory = [];
let categoryNavHistoryIndex = -1;
let isNavigatingCategoryHistory = false;

function recordCategoryNavigation(lesson, group, isHard) {
  if (isNavigatingCategoryHistory) return;
  if (!lesson) return;
  const current = categoryNavHistory[categoryNavHistoryIndex];
  if (current && current.lesson === lesson && current.group === group && current.isHard === isHard) {
    return;
  }
  categoryNavHistory = categoryNavHistory.slice(0, categoryNavHistoryIndex + 1);
  categoryNavHistory.push({ lesson, group, isHard });
  categoryNavHistoryIndex = categoryNavHistory.length - 1;
}

function navigateCategoryHistory(direction) {
  const targetIndex = categoryNavHistoryIndex + direction;
  if (targetIndex < 0 || targetIndex >= categoryNavHistory.length) {
    return false;
  }
  categoryNavHistoryIndex = targetIndex;
  const target = categoryNavHistory[categoryNavHistoryIndex];
  if (!target) return false;

  isNavigatingCategoryHistory = true;
  try {
    if (target.group && target.group !== currentSettings.activeDbGroup) {
      currentSettings.activeDbGroup = target.group;
      syncSettingsDropdownsFromActiveGroup();
      populateLessonsDropdown();
    }
    if (typeof target.isHard === 'boolean' && target.isHard !== currentSettings.isHard) {
      currentSettings.isHard = target.isHard;
      const hardRadio = document.getElementById('mode-hard');
      const normalRadio = document.getElementById('mode-normal');
      if (target.isHard) {
        if (hardRadio) hardRadio.checked = true;
      } else {
        if (normalRadio) normalRadio.checked = true;
      }
    }
    if (target.lesson !== 'Multi-Category View' && currentSettings.multiCategoryConfig) {
      currentSettings.multiCategoryConfig.active = false;
    }
    currentSettings.currentLesson = target.lesson;
    syncOrderModeForCategoryNavigation(target.lesson, null);
    const selectLesson = document.getElementById('select-lesson');
    if (selectLesson) selectLesson.value = target.lesson;

    currentSettings.focusedWordIndex = -1;
    currentSettings.selectedWordIndices = [];
    saveSettings();
    renderCards();
    showToast(`Navigated to: ${cleanCategoryNameForUI(target.lesson)}`, 'info');
  } finally {
    isNavigatingCategoryHistory = false;
  }
  return true;
}

// Speech Synthesis State
let jpVoice = null;
let enVoice = null;
let isPlayingAll = false;
let playAllIndex = 0;
let playAllTimeout = null;
let currentUtterance = null;

// Quiz State
let quizWords = [];
let quizCurrentIndex = 0;
let quizScore = 0;
let quizIsAnswered = false;

// ==========================================================================
// UTILITY FUNCTIONS & TOAST SYSTEM
// ==========================================================================

// Parse multi-line string vocabulary block into array of word objects
function parseWords(text) {
  if (!text) return [];
  const blocks = text.split(/\n\s*\n/);
  const words = [];
  blocks.forEach(block => {
    const rawLines = block.split('\n').map(l => l.trim());
    while (rawLines.length > 0 && rawLines[0] === '') rawLines.shift();
    while (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop();
    if (rawLines.length >= 3) {
      const jp = rawLines[0];
      const eng = rawLines[1];
      const romaji = rawLines[2];
      const kanji = rawLines.length >= 4 ? rawLines[3] : "";
      let tags = [];
      if (rawLines.length >= 5 && rawLines[4]) {
        tags = rawLines[4].split(',').map(t => t.trim()).filter(t => t.length > 0);
      }
      words.push({
        japanese: jp,
        english: eng,
        romaji: romaji,
        kanji: kanji,
        tags: tags
      });
    }
  });
  return words;
}

// Convert parsed words array back into text format (3, 4, or 5 lines per block)
function serializeWords(wordsArray) {
  if (!wordsArray || wordsArray.length === 0) return "";
  let text = "\n";
  wordsArray.forEach(w => {
    const hasKanji = (w.kanji && w.kanji.trim());
    const hasTags = (Array.isArray(w.tags) && w.tags.length > 0);
    if (hasTags) {
      const kanjiLine = (w.kanji !== undefined && w.kanji !== null) ? w.kanji : "";
      const tagsStr = w.tags.map(t => t.trim()).filter(Boolean).join(', ');
      text += `${w.japanese}\n${w.english}\n${w.romaji}\n${kanjiLine}\n${tagsStr}\n\n`;
    } else if (hasKanji) {
      text += `${w.japanese}\n${w.english}\n${w.romaji}\n${w.kanji}\n\n`;
    } else {
      text += `${w.japanese}\n${w.english}\n${w.romaji}\n\n`;
    }
  });
  return text;
}

// Simple Toast Alert Notification System
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${message}</span>
    <button class="toast-close" style="background:none;border:none;cursor:pointer;font-weight:700;">&times;</button>
  `;
  
  // Close toast on button click
  toast.querySelector('.toast-close')?.addEventListener('click', () => {
    toast.remove();
  });
  
  container.appendChild(toast);
  
  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 200);
  }, 3000);
}

// Helper to shuffle array (Fisher-Yates)
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Check if two Japanese inputs match, considering alternatives
function checkJapaneseMatch(userInput, correctWord) {
  if (!userInput || !correctWord) return false;
  const cleanedInput = userInput.trim().toLowerCase();
  const alternatives = correctWord.split('(or)').map(item => item.trim().toLowerCase());
  if (alternatives.includes(cleanedInput)) return true;

  const norm = str => str.replace(/[\s~～()\[\]（）]/g, '');
  const normInput = norm(cleanedInput);
  for (const alt of alternatives) {
    if (norm(alt) === normInput) return true;
    if (alt.includes('/')) {
      const m = alt.match(/\[([^/\]]+)\/([^/\]]+)\]/);
      if (m) {
        const beforeSlash = m[1];
        const afterSlash = m[2];
        const particleMatch = afterSlash.match(/^(.+?)([がをにでへと].*)$/);
        if (particleMatch) {
          const word2 = particleMatch[1];
          const rest = particleMatch[2];
          const alt1 = alt.replace(m[0], beforeSlash + rest);
          const alt2 = alt.replace(m[0], word2 + rest);
          if (norm(alt1) === normInput || norm(alt2) === normInput) return true;
        }
      }
      const p1 = alt.replace(/\[?([^/\]\s]+)\/([^/\]\s]+)\]?/g, '$1');
      const p2 = alt.replace(/\[?([^/\]\s]+)\/([^/\]\s]+)\]?/g, '$2');
      if (norm(p1) === normInput || norm(p2) === normInput) return true;
    }
  }
  return false;
}

// Check if two English inputs match, considering comma alternatives
function checkEnglishMatch(userInput, correctWord) {
  const cleanedInput = userInput.trim().toLowerCase();
  const alternatives = correctWord.split(',').map(item => item.trim().toLowerCase());
  // Accept if it matches any comma-separated meaning, or the full correct string
  return alternatives.includes(cleanedInput) || cleanedInput === correctWord.trim().toLowerCase();
}

// Clean Japanese speak text by stripping alternatives to prevent spoken garbage
function cleanJapaneseSpeakText(text) {
  if (!text) return "";
  let clean = text;
  if (clean.includes('(or)')) {
    clean = clean.split('(or)')[0].trim();
  }
  if (clean.includes('/')) {
    const m = clean.match(/\[([^/\]]+)\/([^/\]]+)\]/);
    if (m) {
      const beforeSlash = m[1];
      const afterSlash = m[2];
      const particleMatch = afterSlash.match(/^(.+?)([がをにでへと].*)$/);
      if (particleMatch) {
        clean = clean.replace(m[0], beforeSlash + particleMatch[2]);
      } else {
        clean = clean.replace(m[0], beforeSlash);
      }
    } else {
      clean = clean.replace(/([^\s/]+)\/([^\s/]+)/, '$1');
    }
  }
  return clean.replace(/[\[\]~/～（）()]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Get the key name for flag storage
function getWordKey(word) {
  return `${word.japanese}::${word.english}`;
}

// ==========================================================================
// PERSISTENCE & CACHE MANAGEMENT
// ==========================================================================

// Same Meaning, Same Romaji, Show All, and word categories calculation caches to prevent performance bottlenecks
let sameMeaningWordsCache = null;
let sameMeaningWordsKeysCache = null;
let sameRomajiWordsCache = null;
let sameRomajiWordsKeysCache = null;
let showAllWordsCache = null;
let wordCategoriesCache = null;
let bothLessonsAndGenkisCache = null;

function clearAllStateCaches() {
  sameMeaningWordsCache = null;
  sameMeaningWordsKeysCache = null;
  sameRomajiWordsCache = null;
  sameRomajiWordsKeysCache = null;
  showAllWordsCache = null;
  wordCategoriesCache = null;
  bothLessonsAndGenkisCache = null;
}

// URL CATEGORY DATA MANAGEMENT (Saving active category to URL instead of local storage)
function getCategoryDataFromUrl() {
  if (typeof window === 'undefined' || !window.location) return null;

  let cat = null;
  let group = null;
  let isHard = false;
  let order = null;

  try {
    // 1. Try URL Search Params
    if (window.location.search) {
      const params = new URLSearchParams(window.location.search);
      cat = params.get('cat') || params.get('category') || params.get('lesson');
      group = params.get('group') || params.get('dbGroup') || params.get('db');
      const typeParam = params.get('type') || params.get('mode') || params.get('hard');
      if (typeParam && (typeParam.toLowerCase() === 'hard' || typeParam === '1' || typeParam.toLowerCase() === 'true')) {
        isHard = true;
      }
      const orderParam = params.get('order');
      if (orderParam && (orderParam.toLowerCase() === 'original' || orderParam.toLowerCase() === 'custom')) {
        order = orderParam.toLowerCase();
      }
    }

    // 2. If not found in search, try Hash Params
    if (!cat && window.location.hash) {
      const rawHash = window.location.hash.replace(/^#/, '').trim();
      if (rawHash) {
        if (rawHash.includes('=') || rawHash.includes('&')) {
          const hashParams = new URLSearchParams(rawHash);
          cat = hashParams.get('cat') || hashParams.get('category') || hashParams.get('lesson');
          if (!group) group = hashParams.get('group') || hashParams.get('dbGroup') || hashParams.get('db');
          const typeParam = hashParams.get('type') || hashParams.get('mode') || hashParams.get('hard');
          if (typeParam && (typeParam.toLowerCase() === 'hard' || typeParam === '1' || typeParam.toLowerCase() === 'true')) {
            isHard = true;
          }
          const orderParam = hashParams.get('order');
          if (!order && orderParam && (orderParam.toLowerCase() === 'original' || orderParam.toLowerCase() === 'custom')) {
            order = orderParam.toLowerCase();
          }
        } else {
          try {
            cat = decodeURIComponent(rawHash);
          } catch (e) {
            cat = rawHash;
          }
        }
      }
    }
  } catch (err) {
    console.warn("Error parsing category from URL:", err);
  }

  if (!cat) return null;

  cat = cat.trim();
  if (cat.startsWith("Grammer ")) {
    cat = cat.replace(/^Grammer /, "Grm ");
  }
  if (cat.endsWith(" - Hard")) {
    cat = cat.replace(" - Hard", "");
    isHard = true;
  }

  if (!group) {
    group = determineGroupForCategory(cat);
  }

  return { category: cat, group: group, isHard: isHard, order: order };
}

function updateUrlWithCategoryData() {
  if (typeof window === 'undefined' || !window.location) return;

  const cat = currentSettings.currentLesson;
  if (!cat || cat === 'Search Results' || cat === 'Search Results - Hard') {
    return;
  }

  const orderVal = isInOriginalOrder() ? 'original' : 'custom';

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('cat', cat);
    if (currentSettings.activeDbGroup) {
      url.searchParams.set('group', currentSettings.activeDbGroup);
    }
    url.searchParams.set('order', orderVal);
    if (currentSettings.isHard && orderVal !== 'original') {
      url.searchParams.set('type', 'hard');
    } else {
      url.searchParams.delete('type');
    }
    // Clean up alternative aliases if present
    url.searchParams.delete('category');
    url.searchParams.delete('lesson');
    url.searchParams.delete('mode');
    url.searchParams.delete('hard');

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch (e) {
    try {
      const catEnc = encodeURIComponent(cat);
      const grpEnc = encodeURIComponent(currentSettings.activeDbGroup || '');
      const hardStr = (currentSettings.isHard && orderVal !== 'original') ? '&type=hard' : '';
      window.location.hash = `cat=${catEnc}&group=${grpEnc}&order=${orderVal}${hardStr}`;
    } catch (err) {
      console.warn("Could not update URL with category data:", err);
    }
  }
}

function handleUrlCategoryChange() {
  const urlData = getCategoryDataFromUrl();
  if (urlData && urlData.category) {
    const curOrder = isInOriginalOrder() ? 'original' : 'custom';
    if (urlData.category === currentSettings.currentLesson && 
        urlData.isHard === currentSettings.isHard && 
        (!urlData.order || urlData.order === curOrder) &&
        (!urlData.group || urlData.group === currentSettings.activeDbGroup)) {
      return;
    }

    if (urlData.group && urlData.group !== currentSettings.activeDbGroup) {
      currentSettings.activeDbGroup = urlData.group;
      syncSettingsDropdownsFromActiveGroup();
    }
    currentSettings.currentLesson = urlData.category;
    currentSettings.isHard = !!urlData.isHard;
    syncOrderModeForCategoryNavigation(urlData.category, urlData.order || null);
    
    // Update radio buttons
    const modeNormal = document.getElementById('mode-normal');
    const modeHard = document.getElementById('mode-hard');
    if (modeNormal && modeHard) {
      modeNormal.checked = !currentSettings.isHard;
      modeHard.checked = currentSettings.isHard;
    }

    populateLessonsDropdown();
    const selectLesson = document.getElementById('select-lesson');
    if (selectLesson) selectLesson.value = currentSettings.currentLesson;

    renderCards();
    updateQuickLgeButtons();
    populateQuizSetupLessons();
  }
}

// Save application state to local storage & URL
function saveSettings() {
  const cat = currentSettings.currentLesson;
  if (cat && cat !== 'Search Results' && cat !== 'Search Results - Hard') {
    if (!currentSettings.lastGroupCategories) {
      currentSettings.lastGroupCategories = {};
    }
    currentSettings.lastGroupCategories[currentSettings.activeDbGroup] = cat;
  }
  localStorage.setItem('n5_app_settings', JSON.stringify(currentSettings));
  clearAllStateCaches();
  updateUrlWithCategoryData();
}

function saveWords() {
  const partitioned = {};
  const partitionedOrig = {};
  DB_CONFIGS.forEach(cfg => {
    partitioned[cfg.id] = {};
    if (cfg.origStorageKey) partitionedOrig[cfg.id] = {};
  });

  for (const key in currentWordsDb) {
    if (key === "Search Results" || key === "Search Results - Hard" ||
        key === "Show All Words" || key === "Same Meaning" ||
        key === "Same Romaji" || key === "Similar Words") {
      continue;
    }
    const dbId = getDatabaseForCategory(key);
    if (!partitioned[dbId]) partitioned[dbId] = {};
    partitioned[dbId][key] = currentWordsDb[key];
  }

  for (const key in currentOriginalWordsDb) {
    if (key === "Search Results" || key === "Search Results - Hard" ||
        key === "Show All Words" || key === "Same Meaning" ||
        key === "Same Romaji" || key === "Similar Words" || key.endsWith(" - Hard")) {
      continue;
    }
    const dbId = getDatabaseForCategory(key);
    if (dbId === "Others") continue;
    if (!partitionedOrig[dbId]) partitionedOrig[dbId] = {};
    partitionedOrig[dbId][key] = currentOriginalWordsDb[key];
  }

  DB_CONFIGS.forEach(cfg => {
    localStorage.setItem(cfg.storageKey, JSON.stringify(partitioned[cfg.id] || {}));
    if (cfg.origStorageKey) {
      localStorage.setItem(cfg.origStorageKey, JSON.stringify(partitionedOrig[cfg.id] || {}));
    }
  });
  clearAllStateCaches();
}

function cleanCategoryNameForUI(cat) {
  if (!cat) return "";
  const isHard = cat.endsWith(" - Hard");
  const base = isHard ? cat.replace(" - Hard", "") : cat;

  if (base.startsWith("Lesson ") || base.startsWith("Extra ") || base.startsWith("Genki ")) {
    return truncateCategoryName(isHard ? base + " (Hard)" : base);
  }

  let cleaned = base
    .replace(/\s*E[1-5]$/, "")
    .replace(/\s+[1-5]$/, "")
    .trim();

  return truncateCategoryName(isHard ? cleaned + " (Hard)" : cleaned);
}

// Load application state (restoring settings and parsed words)
function loadState() {
  let settingsInitializedFromJs = false;
  let wordsInitializedFromJs = false;

  // Remove leftover storage from deleted databases/features
  try {
    [
      'ultimate_words',
      'ultimate_app_settings',
      'ultimate_category_partitions',
      'only_n4_n5_words',
      'only_n4_n5_app_settings',
      'only_n4_n5_seeded_all_n4_n5',
      'only_n4_n5_seeded_verbs_n4_n5',
      'n5_special_verbs_n4'
    ].forEach(k => localStorage.removeItem(k));

    if (!localStorage.getItem('n5_full_cleanup_v1')) {
      localStorage.removeItem('n5_words');
      localStorage.removeItem('n5_app_settings');
      localStorage.removeItem('category_custom_orders');
      localStorage.setItem('n5_full_cleanup_v1', 'true');
    }
  } catch (e) {}

  // Clear search query on load so it's not maintained/restored on refresh
  localStorage.removeItem('n5_search_term');

  // URL Category data
  const urlCatData = getCategoryDataFromUrl();

  // 1. Load Settings
  const savedSettings = localStorage.getItem('n5_app_settings');
  if (savedSettings) {
    currentSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
    if (currentSettings.currentLesson === 'Search Results') {
      currentSettings.currentLesson = (currentSettings.lastGroupCategories && currentSettings.lastGroupCategories[currentSettings.activeDbGroup]) || "Lesson 01";
    }
  } else if (typeof appSettings !== 'undefined') {
    currentSettings = { ...DEFAULT_SETTINGS, ...appSettings };
    settingsInitializedFromJs = true;
  } else {
    currentSettings = { ...DEFAULT_SETTINGS };
    settingsInitializedFromJs = true;
  }

  const validActiveGroups = new Set([
    "N5 Lessons", "N4 Lessons", "N3 Lessons", "N2 Lessons", "N1 Lessons",
    "N5 Extra", "N4 Extra", "N3 Extra", "N2 Extra", "N1 Extra",
    "N5 Genki", "N4 Genki",
    "Others"
  ]);
  if (!validActiveGroups.has(currentSettings.activeDbGroup)) {
    currentSettings.activeDbGroup = "N5 Lessons";
    currentSettings.currentLesson = "Lesson 01";
  }

  if (!currentSettings.customCategories) {
    currentSettings.customCategories = [];
  }
  if (!currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') {
    currentSettings.groupCustomCategories = {};
  }
  if (!currentSettings.similarWordGroups) {
    currentSettings.similarWordGroups = [];
  }
  if (!currentSettings.hiddenCategories) {
    currentSettings.hiddenCategories = [];
  }
  if (!currentSettings.othersHiddenSourceGroups) {
    currentSettings.othersHiddenSourceGroups = [];
  }
  if (!currentSettings.othersHiddenLevels) {
    currentSettings.othersHiddenLevels = [];
  }
  if (!currentSettings.othersHiddenGroups || !Array.isArray(currentSettings.othersHiddenGroups)) {
    currentSettings.othersHiddenGroups = [];
  }
  if (!currentSettings.hiddenOthersCategories || !Array.isArray(currentSettings.hiddenOthersCategories)) {
    currentSettings.hiddenOthersCategories = [];
  }
  currentSettings.priorityOrder = getPriorityOrder();
  if (currentSettings.activeOrderMode !== 'original' && currentSettings.activeOrderMode !== 'custom') {
    currentSettings.activeOrderMode = 'original';
  }
  if (currentSettings.lastDestCategory === undefined) {
    currentSettings.lastDestCategory = "";
  }
  if (currentSettings.activeTagFilter === undefined) {
    currentSettings.activeTagFilter = "";
  }
  if (currentSettings.showCategoryModeActive === undefined) {
    currentSettings.showCategoryModeActive = true;
  }
  if (currentSettings.showKanjiInfo === undefined) {
    currentSettings.showKanjiInfo = false;
  }
  try {
    const savedShowKanjiInfo = localStorage.getItem('n5_show_kanji_info');
    if (savedShowKanjiInfo !== null) {
      currentSettings.showKanjiInfo = (savedShowKanjiInfo === 'true');
    }
  } catch (e) {}
  if (currentSettings.specialMode === undefined) {
    currentSettings.specialMode = false;
  }
  try {
    const savedSpecialMode = localStorage.getItem('n5_special_mode');
    if (savedSpecialMode !== null) {
      currentSettings.specialMode = (savedSpecialMode === 'true');
    }
  } catch (e) {}
  if (!currentSettings.customDisplayConfig) {
    currentSettings.customDisplayConfig = { ...DEFAULT_SETTINGS.customDisplayConfig };
  } else {
    if (!currentSettings.customDisplayConfig.lines || !Array.isArray(currentSettings.customDisplayConfig.lines)) {
      currentSettings.customDisplayConfig.lines = ["english", "japanese", "romaji", "kanji"];
    }
    if (!currentSettings.customDisplayConfig.lineCount) {
      currentSettings.customDisplayConfig.lineCount = 3;
    }
    if (!currentSettings.customDisplayConfig.bigText) {
      currentSettings.customDisplayConfig.bigText = "line1";
    }
  }
  if (!currentSettings.lastGroupCategories || typeof currentSettings.lastGroupCategories !== 'object') {
    currentSettings.lastGroupCategories = { ...DEFAULT_SETTINGS.lastGroupCategories };
  } else {
    const cleanedLastCats = {};
    for (const key in DEFAULT_SETTINGS.lastGroupCategories) {
      cleanedLastCats[key] = currentSettings.lastGroupCategories[key] || DEFAULT_SETTINGS.lastGroupCategories[key];
    }
    currentSettings.lastGroupCategories = cleanedLastCats;
  }

  // Initialize and merge custom category orders
  if (!currentSettings.customCategoryOrders || typeof currentSettings.customCategoryOrders !== 'object') {
    currentSettings.customCategoryOrders = {};
  }
  try {
    const rawOrders = localStorage.getItem('category_custom_orders');
    if (rawOrders) {
      currentSettings.customCategoryOrders = { ...JSON.parse(rawOrders), ...currentSettings.customCategoryOrders };
    }
  } catch (e) {}
  try {
    localStorage.setItem('category_custom_orders', JSON.stringify(currentSettings.customCategoryOrders));
  } catch (e) {}

  if (!currentSettings.multiCategoryConfig || typeof currentSettings.multiCategoryConfig !== 'object') {
    currentSettings.multiCategoryConfig = { active: false, categories: [], mode: 'both' };
  }

  // 2. Load Vocabulary per Database (N5, N4, N3, N2, N1, Others) — Custom + Original Order
  currentWordsDb = {};
  currentOriginalWordsDb = {};
  let anyPerDbMissingInStorage = false;
  let didModifyPerDbStorage = false;

  const normalizeLoadedWordList = (list) => {
    if (!Array.isArray(list)) return [];
    list.forEach(w => {
      if (!w.tags) w.tags = [];
      if (w.kanji === undefined) w.kanji = "";
    });
    return list;
  };

  DB_CONFIGS.forEach(cfg => {
    const rawSavedDb = localStorage.getItem(cfg.storageKey);
    const defaultObj = cfg.getDefaultObj();
    if (rawSavedDb) {
      try {
        const parsedDb = JSON.parse(rawSavedDb);
        for (const key in parsedDb) {
          currentWordsDb[key] = normalizeLoadedWordList(parsedDb[key]);
        }
        if (defaultObj) {
          for (const key in defaultObj) {
            if (!currentWordsDb[key]) {
              currentWordsDb[key] = parseWords(defaultObj[key]);
              didModifyPerDbStorage = true;
            }
          }
        }
      } catch (e) {
        anyPerDbMissingInStorage = true;
      }
    } else {
      anyPerDbMissingInStorage = true;
      if (defaultObj) {
        for (const key in defaultObj) {
          currentWordsDb[key] = parseWords(defaultObj[key]);
        }
        wordsInitializedFromJs = true;
      }
    }

    if (cfg.origStorageKey) {
      const rawOrigDb = localStorage.getItem(cfg.origStorageKey);
      const origDefaultObj = cfg.getOrigDefaultObj ? cfg.getOrigDefaultObj() : null;
      if (rawOrigDb) {
        try {
          const parsedOrig = JSON.parse(rawOrigDb);
          for (const key in parsedOrig) {
            currentOriginalWordsDb[key] = normalizeLoadedWordList(parsedOrig[key]);
          }
          if (origDefaultObj) {
            for (const key in origDefaultObj) {
              if (!currentOriginalWordsDb[key]) {
                currentOriginalWordsDb[key] = parseWords(origDefaultObj[key]);
                didModifyPerDbStorage = true;
              }
            }
          }
        } catch (e) {}
      } else if (origDefaultObj) {
        for (const key in origDefaultObj) {
          currentOriginalWordsDb[key] = parseWords(origDefaultObj[key]);
        }
        wordsInitializedFromJs = true;
      }
    }
  });

  // Fallback support for legacy combined n5_words / allWords (if present)
  const legacySavedWords = localStorage.getItem('n5_words');
  if (legacySavedWords && anyPerDbMissingInStorage) {
    try {
      const legacyParsed = JSON.parse(legacySavedWords);
      for (const key in legacyParsed) {
        if (!currentWordsDb[key] || currentWordsDb[key].length === 0) {
          currentWordsDb[key] = normalizeLoadedWordList(legacyParsed[key]);
        }
      }
      didModifyPerDbStorage = true;
    } catch (e) {}
  }

  if (typeof allWords !== 'undefined' && allWords) {
    for (const key in allWords) {
      if (!currentWordsDb[key] || currentWordsDb[key].length === 0) {
        currentWordsDb[key] = parseWords(allWords[key]);
      }
    }
  }

  if (didModifyPerDbStorage) {
    wordsInitializedFromJs = true;
  }

  // Ensure kept categories exist for currentWordsDb & currentOriginalWordsDb
  for (let i = 1; i <= 125; i++) {
    const lStr = `Lesson ${String(i).padStart(2, '0')}`;
    if (!currentWordsDb[lStr]) currentWordsDb[lStr] = [];
    if (!currentWordsDb[`${lStr} - Hard`]) currentWordsDb[`${lStr} - Hard`] = [];
    if (!currentOriginalWordsDb[lStr]) currentOriginalWordsDb[lStr] = [];
  }

  for (let i = 1; i <= 125; i++) {
    const eStr = `Extra ${String(i).padStart(2, '0')}`;
    if (!currentWordsDb[eStr]) currentWordsDb[eStr] = [];
    if (!currentWordsDb[`${eStr} - Hard`]) currentWordsDb[`${eStr} - Hard`] = [];
    if (!currentOriginalWordsDb[eStr]) currentOriginalWordsDb[eStr] = [];
  }

  for (let i = 1; i <= 23; i++) {
    const gStr = `Genki ${String(i).padStart(2, '0')}`;
    if (!currentWordsDb[gStr]) currentWordsDb[gStr] = [];
    if (!currentWordsDb[`${gStr} - Hard`]) currentWordsDb[`${gStr} - Hard`] = [];
    if (!currentOriginalWordsDb[gStr]) currentOriginalWordsDb[gStr] = [];
  }

  if (!currentWordsDb["Dummy Category"]) currentWordsDb["Dummy Category"] = [];
  if (!currentWordsDb["Dummy Category - Hard"]) currentWordsDb["Dummy Category - Hard"] = [];

  currentSettings.customCategories.forEach(cat => {
    if (!currentWordsDb[cat]) currentWordsDb[cat] = [];
    if (!currentWordsDb[cat + " - Hard"]) currentWordsDb[cat + " - Hard"] = [];
    if (getDatabaseForCategory(cat) !== "Others" && !currentOriginalWordsDb[cat]) {
      currentOriginalWordsDb[cat] = [];
    }
  });

  // 3. Category Data from URL (Priority over local storage)
  if (urlCatData && urlCatData.category) {
    currentSettings.currentLesson = urlCatData.category;
    if (urlCatData.group && validActiveGroups.has(urlCatData.group)) {
      currentSettings.activeDbGroup = urlCatData.group;
    } else {
      currentSettings.activeDbGroup = determineGroupForCategory(urlCatData.category);
    }
    currentSettings.isHard = !!urlCatData.isHard;
    syncOrderModeForCategoryNavigation(currentSettings.currentLesson, urlCatData.order || null);
  } else {
    if (!currentSettings.currentLesson || currentSettings.currentLesson === 'Search Results') {
      currentSettings.currentLesson = (currentSettings.lastGroupCategories && currentSettings.lastGroupCategories[currentSettings.activeDbGroup]) || DEFAULT_SETTINGS.currentLesson;
    }
    if (!currentSettings.activeDbGroup) {
      currentSettings.activeDbGroup = DEFAULT_SETTINGS.activeDbGroup;
    }
    syncOrderModeForCategoryNavigation(currentSettings.currentLesson, null);
  }

  updateUrlWithCategoryData();

  if (settingsInitializedFromJs) {
    saveSettings();
  }
  if (wordsInitializedFromJs) {
    saveWords();
  }
}

// ==========================================================================
// AUDIO & SPEECH SYNTHESIS ENGINE
// ==========================================================================

function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  // Target Japanese and English voices
  jpVoice = voices.find(v => v.lang.startsWith('ja') || v.lang.includes('JP')) || null;
  enVoice = voices.find(v => v.lang.startsWith('en') || v.lang.includes('US') || v.lang.includes('GB')) || null;
}

// Initialize Speech voice callback
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();
}

// Trigger speech synthesis for a block of text
function speakText(text, lang, callback) {
  if (!('speechSynthesis' in window)) {
    if (callback) callback();
    return;
  }
  
  // Cancel current speech
  window.speechSynthesis.cancel();
  
  if (!text) {
    if (callback) callback();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  if (lang === 'ja') {
    utterance.lang = 'ja-JP';
    if (jpVoice) utterance.voice = jpVoice;
  } else {
    utterance.lang = 'en-US';
    if (enVoice) utterance.voice = enVoice;
  }

  utterance.onend = () => {
    currentUtterance = null;
    if (callback) callback();
  };

  utterance.onerror = (e) => {
    console.error("Speech Synthesis Error:", e);
    currentUtterance = null;
    if (callback) callback();
  };

  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

// Stop any active text-to-speech audio
function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (playAllTimeout) {
    clearTimeout(playAllTimeout);
    playAllTimeout = null;
  }
  isPlayingAll = false;
  currentUtterance = null;
  updatePlayAllButtonState();
  removeSpeakingActiveClasses();
}

function removeSpeakingActiveClasses() {
  document.querySelectorAll('.vocab-card.speaking-active').forEach(el => {
    el.classList.remove('speaking-active');
  });
}

// Update Play All button display
function updatePlayAllButtonState() {
  const btn = document.getElementById('btn-play-all');
  if (!btn) return;
  const playIcon = btn.querySelector('.play-icon');
  const pauseIcon = btn.querySelector('.pause-icon');
  const textSpan = btn.querySelector('span');

  if (isPlayingAll) {
    playIcon.classList.add('hidden');
    pauseIcon.classList.remove('hidden');
    textSpan.textContent = "Stop Play";
  } else {
    playIcon.classList.remove('hidden');
    pauseIcon.classList.add('hidden');
    textSpan.textContent = "Play All";
  }
}

// Loop execution for Play All mode
function playNextCardInPlayAll() {
  if (!isPlayingAll) return;
  const words = getActiveWords();
  if (words.length === 0) {
    stopSpeech();
    return;
  }
  if (playAllIndex >= words.length) {
    playAllIndex = 0;
  }

  // Set focused word index
  currentSettings.focusedWordIndex = playAllIndex;
  currentSettings.selectedWordIndices = [playAllIndex];
  saveSettings();
  renderCards();

  // Scroll active card(s) into view
  const activeCards = document.querySelectorAll ? document.querySelectorAll(`.vocab-card[data-index="${playAllIndex}"]`) : [];
  if (activeCards && activeCards.length > 0) {
    if (typeof activeCards[0].scrollIntoView === 'function') {
      activeCards[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    activeCards.forEach(c => c.classList.add('speaking-active'));
  } else {
    const card = document.querySelector(`.vocab-card[data-index="${playAllIndex}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      card.classList.add('speaking-active');
    }
  }

  const word = words[playAllIndex];
  const mode = currentSettings.displayMode;
  const gapMs = parseFloat(currentSettings.readingGap) * 1000;

  if (mode === 'big-english') {
    speakText(word.english, 'en', () => {
      if (!isPlayingAll) return;
      playAllTimeout = setTimeout(() => {
        speakText(cleanJapaneseSpeakText(word.japanese), 'ja', () => {
          if (!isPlayingAll) return;
          playAllTimeout = setTimeout(() => {
            playAllIndex++;
            playNextCardInPlayAll();
          }, gapMs);
        });
      }, gapMs);
    });
  } else if (mode === 'big-japanese') {
    speakText(cleanJapaneseSpeakText(word.japanese), 'ja', () => {
      if (!isPlayingAll) return;
      playAllTimeout = setTimeout(() => {
        speakText(word.english, 'en', () => {
          if (!isPlayingAll) return;
          playAllTimeout = setTimeout(() => {
            playAllIndex++;
            playNextCardInPlayAll();
          }, gapMs);
        });
      }, gapMs);
    });
  } else if (mode === 'english-only') {
    speakText(word.english, 'en', () => {
      if (!isPlayingAll) return;
      playAllTimeout = setTimeout(() => {
        playAllIndex++;
        playNextCardInPlayAll();
      }, gapMs);
    });
  } else {
    // Japanese only or Romaji only
    speakText(cleanJapaneseSpeakText(word.japanese), 'ja', () => {
      if (!isPlayingAll) return;
      playAllTimeout = setTimeout(() => {
        playAllIndex++;
        playNextCardInPlayAll();
      }, gapMs);
    });
  }
}

function togglePlayAll() {
  if (isPlayingAll) {
    stopSpeech();
  } else {
    const words = getActiveWords();
    if (words.length === 0) {
      showToast("No words to play in this lesson list.", "info");
      return;
    }
    isPlayingAll = true;
    updatePlayAllButtonState();
    // Play from current focused word, or from start
    playAllIndex = currentSettings.focusedWordIndex >= 0 ? currentSettings.focusedWordIndex : 0;
    playNextCardInPlayAll();
  }
}

// ==========================================================================
// CORE LAYOUT RENDERING & CARD LOGIC
// ==========================================================================

function getLessonsForActiveGroup() {
  const group = currentSettings.activeDbGroup || "N5 Lessons";
  const lessons = [];

  const addStandard = (prefix, start, end) => {
    for (let i = start; i <= end; i++) {
      lessons.push(`${prefix} ${String(i).padStart(2, '0')}`);
    }
  };

  const addCustom = (suffix) => {
    const allKeys = Object.keys(currentWordsDb).filter(k => !k.endsWith(" - Hard"));
    allKeys.forEach(k => {
      if (k.endsWith(suffix)) {
        if (!lessons.includes(k)) lessons.push(k);
      }
    });
  };

  if (group === "N5 Lessons") addStandard("Lesson", 1, 25);
  else if (group === "N4 Lessons") addStandard("Lesson", 26, 50);
  else if (group === "N3 Lessons") addStandard("Lesson", 51, 75);
  else if (group === "N2 Lessons") addStandard("Lesson", 76, 100);
  else if (group === "N1 Lessons") addStandard("Lesson", 101, 125);

  else if (group === "N5 Extra") {
    addStandard("Extra", 1, 25);
    addCustom(" E5");
  } else if (group === "N4 Extra") {
    addStandard("Extra", 26, 50);
    addCustom(" E4");
  } else if (group === "N3 Extra") {
    addStandard("Extra", 51, 75);
    addCustom(" E3");
  } else if (group === "N2 Extra") {
    addStandard("Extra", 76, 100);
    addCustom(" E2");
  } else if (group === "N1 Extra") {
    addStandard("Extra", 101, 125);
    addCustom(" E1");
  }

  else if (group === "N5 Genki") addStandard("Genki", 1, 12);
  else if (group === "N4 Genki") addStandard("Genki", 13, 23);

  else if (group === "Others") {
    const isOtherCat = (k) => {
      const assignedGrp = getAssignedCustomGroup(k);
      if (assignedGrp && assignedGrp !== group) return false;
      return !k.endsWith(" - Hard") &&
             !k.endsWith(" E5") && !k.endsWith(" E4") && !k.endsWith(" E3") && !k.endsWith(" E2") && !k.endsWith(" E1") &&
             !k.match(/^Lesson\s+\d+/i) &&
             !k.match(/^Extra\s+\d+/i) &&
             !k.match(/^Genki\s+\d+/i) &&
             k !== "Show All Words" && k !== "Same Meaning" && k !== "Same Romaji" && k !== "Similar Words";
    };

    const allKeys = Object.keys(currentWordsDb);
    allKeys.forEach(k => {
      if (isOtherCat(k) && !lessons.includes(k)) {
        lessons.push(k);
      }
    });
    if (currentSettings.customCategories) {
      currentSettings.customCategories.forEach(cat => {
        if (isOtherCat(cat) && !lessons.includes(cat)) {
          lessons.push(cat);
        }
      });
    }
  }

  getGroupCustomCategories(group).forEach(cat => {
    if (!lessons.includes(cat)) {
      lessons.push(cat);
    }
  });

  if (group === "Others" && lessons.length === 0) {
    lessons.push("Dummy Category");
  }

  return lessons;
}

/** Return custom categories created specifically inside the given standard group. */
function getGroupCustomCategories(group) {
  if (!group || !currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') {
    return [];
  }
  const list = currentSettings.groupCustomCategories[group];
  if (!Array.isArray(list)) return [];
  return list.filter(cat => cat && !cat.endsWith(" - Hard"));
}

/** Return the standard group a custom category is explicitly assigned to, or null. */
function getAssignedCustomGroup(catName) {
  if (!catName || !currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') {
    return null;
  }
  const baseName = catName.endsWith(" - Hard") ? catName.replace(" - Hard", "") : catName;
  for (const grp of Object.keys(currentSettings.groupCustomCategories)) {
    const list = currentSettings.groupCustomCategories[grp];
    if (Array.isArray(list) && list.includes(baseName)) {
      return grp;
    }
  }
  return null;
}

/** Assign a custom category cleanly to targetGroup, removing it from any prior group assignment. */
function assignCustomCategoryToGroup(catName, targetGroup) {
  if (!catName || !targetGroup) return;
  if (!currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') {
    currentSettings.groupCustomCategories = {};
  }
  removeCustomCategoryFromGroups(catName);
  if (!Array.isArray(currentSettings.groupCustomCategories[targetGroup])) {
    currentSettings.groupCustomCategories[targetGroup] = [];
  }
  if (!currentSettings.groupCustomCategories[targetGroup].includes(catName)) {
    currentSettings.groupCustomCategories[targetGroup].push(catName);
  }
}

/** Rename a category across all groupCustomCategories entries. */
function renameCustomCategoryInGroups(oldName, newName) {
  if (!oldName || !newName || !currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') return;
  for (const grp of Object.keys(currentSettings.groupCustomCategories)) {
    const list = currentSettings.groupCustomCategories[grp];
    if (Array.isArray(list)) {
      const idx = list.indexOf(oldName);
      if (idx >= 0) list[idx] = newName;
    }
  }
}

/** Remove a category from all groupCustomCategories entries. */
function removeCustomCategoryFromGroups(catName) {
  if (!catName || !currentSettings.groupCustomCategories || typeof currentSettings.groupCustomCategories !== 'object') return;
  for (const grp of Object.keys(currentSettings.groupCustomCategories)) {
    if (Array.isArray(currentSettings.groupCustomCategories[grp])) {
      currentSettings.groupCustomCategories[grp] = currentSettings.groupCustomCategories[grp].filter(c => c !== catName);
    }
  }
}

function getCategoryOrderGroupKey() {
  return currentSettings.activeDbGroup || "N5 Lessons";
}

function getCategoriesForActiveGroup() {
  return getLessonsForActiveGroup();
}

function getOrderedCategoriesForActiveGroup() {
  const selectLesson = document.getElementById('select-lesson');
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  const listFromDom = [];
  if (selectLesson && selectLesson.options && selectLesson.options.length > 0) {
    for (let i = 0; i < selectLesson.options.length; i++) {
      const val = selectLesson.options[i].value;
      if (val && !reserved.includes(val) && !val.startsWith("Search Results")) {
        listFromDom.push(val);
      }
    }
  }
  if (listFromDom.length > 0) {
    return listFromDom;
  }

  // Fallback if DOM options are not present:
  const categories = getLessonsForActiveGroup();
  const groupOrderKey = getCategoryOrderGroupKey();
  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[groupOrderKey];
  if (customOrder && Array.isArray(customOrder) && customOrder.length > 0) {
    const orderMap = new Map();
    customOrder.forEach((cat, idx) => orderMap.set(cat, idx));
    categories.sort((a, b) => {
      const idxA = orderMap.has(a) ? orderMap.get(a) : 999999;
      const idxB = orderMap.has(b) ? orderMap.get(b) : 999999;
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  } else {
    categories.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }
  return categories;
}

function sortCategoriesInDisplayOrder(categories) {
  if (!categories || !Array.isArray(categories) || categories.length <= 1) {
    return categories || [];
  }

  const orderedGroup = getOrderedCategoriesForActiveGroup();
  const orderMap = new Map();
  if (orderedGroup && Array.isArray(orderedGroup)) {
    orderedGroup.forEach((cat, idx) => {
      orderMap.set(cat, idx);
      orderMap.set(cleanCategoryNameForUI(cat), idx);
    });
  }
  const groupOrderKey = getCategoryOrderGroupKey();
  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[groupOrderKey];
  if (customOrder && Array.isArray(customOrder)) {
    customOrder.forEach((cat, idx) => {
      if (!orderMap.has(cat)) {
        orderMap.set(cat, idx);
        orderMap.set(cleanCategoryNameForUI(cat), idx);
      }
    });
  }

  const sorted = [...categories];
  sorted.sort((a, b) => {
    const cleanA = cleanCategoryNameForUI(a);
    const cleanB = cleanCategoryNameForUI(b);
    const idxA = orderMap.has(a) ? orderMap.get(a) : (orderMap.has(cleanA) ? orderMap.get(cleanA) : 999999);
    const idxB = orderMap.has(b) ? orderMap.get(b) : (orderMap.has(cleanB) ? orderMap.get(cleanB) : 999999);
    if (idxA !== idxB) return idxA - idxB;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });

  return sorted;
}

// Get key for currently selected lesson list
function getActiveLessonKey() {
  let key = currentSettings.currentLesson;
  if (currentSettings.isHard) {
    key += " - Hard";
  }
  return key;
}

// Get array of word objects currently shown
function getActiveWords() {
  let list = [];
  if (currentSettings.currentLesson === 'Multi-Category View' && currentSettings.multiCategoryConfig && currentSettings.multiCategoryConfig.active) {
    const cfg = currentSettings.multiCategoryConfig || {};
    const selectedCats = Array.isArray(cfg.categories) ? cfg.categories : [];
    const mode = cfg.mode || 'both';
    const db = getActiveDb();
    const combined = [];

    selectedCats.forEach(cat => {
      const normList = (db[cat] || []).filter(isWordVisible);
      const hardKey = cat + " - Hard";
      const hardList = (db[hardKey] || []).filter(isWordVisible);

      if (mode === 'normal') {
        normList.forEach(w => combined.push({ ...w, _sourceCategory: cat, _sourceMode: 'normal' }));
      } else if (mode === 'hard') {
        hardList.forEach(w => combined.push({ ...w, _sourceCategory: cat, _sourceMode: 'hard' }));
      } else {
        // 'both': first selected category normal, then hard; 2nd category normal, then hard...
        normList.forEach(w => combined.push({ ...w, _sourceCategory: cat, _sourceMode: 'normal' }));
        hardList.forEach(w => combined.push({ ...w, _sourceCategory: cat, _sourceMode: 'hard' }));
      }
    });
    list = combined;
  } else if (currentSettings.currentLesson === 'Show All Words') {
    list = getShowAllWords().filter(isWordVisible);
  } else if (currentSettings.currentLesson === 'Same Meaning') {
    list = getSameMeaningWords().filter(isWordVisible);
  } else if (currentSettings.currentLesson === 'Same Romaji') {
    list = getSameRomajiWords().filter(isWordVisible);
  } else if (isInOriginalOrder()) {
    const baseKey = currentSettings.currentLesson;
    list = (currentOriginalWordsDb[baseKey] || []).filter(isWordVisible);
  } else {
    const key = getActiveLessonKey();
    const db = getActiveDb();
    list = (db[key] || []).filter(isWordVisible);
  }

  if (currentSettings.activeTagFilter && currentSettings.activeTagFilter.trim()) {
    const filterTag = currentSettings.activeTagFilter.trim().toLowerCase();
    list = list.filter(w => Array.isArray(w.tags) && w.tags.some(t => t.trim().toLowerCase() === filterTag));
  }

  return list;
}

function splitEnglishMeaningsForMerge(str) {
  if (!str) return [];
  const parts = [];
  let current = "";
  let parenDepth = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '（' || ch === '[' || ch === '［') parenDepth++;
    else if ((ch === ')' || ch === '）' || ch === ']' || ch === '］') && parenDepth > 0) parenDepth--;
    if (parenDepth === 0 && (ch === ',' || ch === ';')) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function mergeEnglishMeanings(eng1, eng2) {
  const parts1 = splitEnglishMeaningsForMerge(eng1);
  const parts2 = splitEnglishMeaningsForMerge(eng2);
  const seen = new Set();
  const merged = [];

  [...parts1, ...parts2].forEach(p => {
    const norm = p.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      merged.push(p);
    }
  });

  return merged.join(', ');
}

function canMergeSameWordDifferentEnglish(word1, word2) {
  if (!word1 || !word2) return false;
  const jp1 = (word1.japanese || '').trim();
  const jp2 = (word2.japanese || '').trim();
  const rom1 = (word1.romaji || '').trim();
  const rom2 = (word2.romaji || '').trim();
  const kan1 = (word1.kanji || '').trim();
  const kan2 = (word2.kanji || '').trim();
  const eng1 = (word1.english || '').trim();
  const eng2 = (word2.english || '').trim();

  return jp1 !== '' && jp1 === jp2 && rom1 === rom2 && kan1 === kan2 && eng1 !== eng2;
}

function mergeDraggedWordWithTarget(word1, word2) {
  const jp = (word1.japanese || '').trim();
  const rom = (word1.romaji || '').trim();
  const kan = (word1.kanji || '').trim();
  const eng1 = (word1.english || '').trim();
  const eng2 = (word2.english || '').trim();
  const mergedEnglish = mergeEnglishMeanings(eng1, eng2);
  if (!mergedEnglish) return false;

  const isOneOfMergedSources = (w) => {
    if (!w) return false;
    if ((w.japanese || '').trim() !== jp) return false;
    if ((w.romaji || '').trim() !== rom) return false;
    if ((w.kanji || '').trim() !== kan) return false;
    const wEng = (w.english || '').trim();
    return wEng === eng1 || wEng === eng2;
  };

  const applyMergedToList = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach(w => {
      if (isOneOfMergedSources(w)) {
        w.english = mergedEnglish;
      }
    });
  };

  // Update the two card objects directly and sync across Custom Order, Original Order, and Similar Words
  word1.english = mergedEnglish;
  word2.english = mergedEnglish;

  const db = getActiveDb();
  for (const key in db) {
    applyMergedToList(db[key]);
  }
  if (typeof currentOriginalWordsDb === 'object' && currentOriginalWordsDb) {
    for (const key in currentOriginalWordsDb) {
      applyMergedToList(currentOriginalWordsDb[key]);
    }
  }
  if (Array.isArray(currentSettings.similarWordGroups)) {
    currentSettings.similarWordGroups.forEach(group => applyMergedToList(group.words));
  }

  // Merge flagCounts if either source had flags
  if (currentSettings.flagCounts) {
    const newFlagKey = `${jp}::${mergedEnglish}`;
    let totalFlags = currentSettings.flagCounts[newFlagKey] || 0;
    for (const oldEng of [eng1, eng2]) {
      const oldFlagKey = `${jp}::${oldEng}`;
      if (oldFlagKey !== newFlagKey && currentSettings.flagCounts[oldFlagKey] !== undefined) {
        totalFlags += currentSettings.flagCounts[oldFlagKey];
        delete currentSettings.flagCounts[oldFlagKey];
      }
    }
    if (totalFlags > 0) {
      currentSettings.flagCounts[newFlagKey] = totalFlags;
    }
  }

  saveWords();
  saveSettings();
  clearAllStateCaches();
  renderCards();
  showToast(`Merged English meanings to "${mergedEnglish}"`, "success");
  return true;
}

function reorderWords(fromIdx, toIdx) {
  if (fromIdx === toIdx) return;

  const activeWords = getActiveWords();
  const inOrig = isInOriginalOrder();
  const key = inOrig ? currentSettings.currentLesson : getActiveLessonKey();
  if (!inOrig && (key === 'Show All Words' || key === 'Similar Words' || key === 'Same Meaning' || key === 'Same Romaji')) return;

  const list = inOrig ? currentOriginalWordsDb[key] : (getActiveDb()[key]);
  if (!Array.isArray(list)) return;

  const draggedWord = (activeWords && activeWords[fromIdx]) || list[fromIdx];
  const targetWord = (activeWords && activeWords[toIdx]) || list[toIdx];

  // If dragged word and target word share Japanese, Romaji, and Kanji with different English, merge meanings on both
  if (draggedWord && targetWord && canMergeSameWordDifferentEnglish(draggedWord, targetWord)) {
    mergeDraggedWordWithTarget(draggedWord, targetWord);
    return;
  }

  const realFromIdx = draggedWord ? list.indexOf(draggedWord) : fromIdx;
  const realToIdx = targetWord ? list.indexOf(targetWord) : toIdx;
  if (realFromIdx < 0 || realFromIdx >= list.length || realToIdx < 0 || realToIdx >= list.length || realFromIdx === realToIdx) return;

  const [movedWord] = list.splice(realFromIdx, 1);
  list.splice(realToIdx, 0, movedWord);

  saveWords();
  renderCards();
}

function getShowAllWords() {
  if (showAllWordsCache) {
    return showAllWordsCache;
  }
  const uniqueMap = new Map();
  const lessons = getLessonsForActiveGroup();
  const db = getActiveDb();
  
  lessons.forEach(lKey => {
    // Normal list
    const listN = db[lKey] || [];
    listN.forEach(w => {
      const dupKey = `${w.japanese.trim()}|${w.english.trim()}|${w.romaji.trim()}`;
      if (!uniqueMap.has(dupKey)) {
        uniqueMap.set(dupKey, w);
      }
    });
    // Hard list
    const listH = db[lKey + " - Hard"] || [];
    listH.forEach(w => {
      const dupKey = `${w.japanese.trim()}|${w.english.trim()}|${w.romaji.trim()}`;
      if (!uniqueMap.has(dupKey)) {
        uniqueMap.set(dupKey, w);
      }
    });
  });
  const merged = Array.from(uniqueMap.values());
  
  const cleanRomajiForSorting = (str) => {
    if (!str) return "";
    return str.replace(/[~()\-]/g, '').trim().toLowerCase();
  };

  merged.sort((a, b) => {
    const romajiA = cleanRomajiForSorting(a.romaji);
    const romajiB = cleanRomajiForSorting(b.romaji);
    return romajiA.localeCompare(romajiB);
  });
  showAllWordsCache = merged;
  return merged;
}

function belongsToAnyCustomCategory(word) {
  if (!word) return false;
  const cats = getAllCategoriesForWord(word);
  const customCats = currentSettings.customCategories || [];
  return cats.some(c => customCats.includes(c));
}

function getAllUniqueTags() {
  const db = getActiveDb();
  const tagSet = new Set();
  for (const cat in db) {
    const list = db[cat] || [];
    list.forEach(w => {
      if (w && Array.isArray(w.tags)) {
        w.tags.forEach(t => {
          if (t && t.trim()) tagSet.add(t.trim());
        });
      }
    });
  }
  return Array.from(tagSet).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

function populateTagFilterDropdown() {
  const select = document.getElementById('select-tag-filter');
  if (!select) return;
  const currentVal = currentSettings.activeTagFilter || "";
  select.innerHTML = '<option value="">All Tags</option>';
  const allTags = getAllUniqueTags();
  allTags.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    if (t.toLowerCase() === currentVal.toLowerCase()) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });
}

function getAllCategoriesForWord(word, options = {}) {
  if (!word || !word.japanese) return [];
  const targetKey = getWordExact4LineKey(word);
  const customOnly = Boolean(options && options.customOnly);
  const dbGroup = currentSettings.activeDbGroup || "standard";
  const cacheKey = `${customOnly ? 'custom' : 'all'}::${dbGroup}::${targetKey}`;

  if (!wordCategoriesCache) {
    wordCategoriesCache = new Map();
  }
  if (wordCategoriesCache.has(cacheKey)) {
    return wordCategoriesCache.get(cacheKey);
  }

  const categories = [];
  const db = getActiveDb();
  const isReservedKey = (key) => (
    !key ||
    key === "Search Results" ||
    key === "Search Results - Hard" ||
    key.startsWith("Search Results") ||
    key === "Show All Words" ||
    key === "Same Meaning" ||
    key === "Same Romaji" ||
    key === "Similar Words" ||
    key === "Multi-Category View"
  );
  const wordMatches = (w) => Boolean(w && w.japanese && getWordExact4LineKey(w) === targetKey);

  // Check all categories in Custom Order (active db)
  for (const key in db) {
    if (isReservedKey(key)) continue;
    const isHardKey = key.endsWith(" - Hard");
    const baseKey = isHardKey ? key.slice(0, -7) : key;

    if (categories.includes(baseKey)) continue;

    const list = db[key] || [];
    if (Array.isArray(list) && list.some(wordMatches)) {
      categories.push(baseKey);
    }
  }

  // Also check Original Order categories unless explicitly restricted to Custom Order
  if (!customOnly && typeof currentOriginalWordsDb === 'object' && currentOriginalWordsDb) {
    for (const key in currentOriginalWordsDb) {
      if (isReservedKey(key) || key.endsWith(" - Hard")) continue;
      if (categories.includes(key)) continue;

      const list = currentOriginalWordsDb[key] || [];
      if (Array.isArray(list) && list.some(wordMatches)) {
        categories.push(key);
      }
    }
  }

  const sorted = sortCategoriesInDisplayOrder(categories);

  wordCategoriesCache.set(cacheKey, sorted);
  return sorted;
}

function getOthersDatabaseCategories() {
  const result = [];
  const isOther = (k) => k && !k.endsWith(" - Hard") && getDatabaseForCategory(k) === "Others" &&
    k !== "Show All Words" && k !== "Same Meaning" && k !== "Same Romaji" && k !== "Similar Words" &&
    k !== "Search Results" && k !== "Multi-Category View";

  Object.keys(currentWordsDb).forEach(k => {
    if (isOther(k) && !result.includes(k)) result.push(k);
  });
  (currentSettings.customCategories || []).forEach(k => {
    if (isOther(k) && !result.includes(k)) result.push(k);
  });
  if (!result.includes("Dummy Category")) result.unshift("Dummy Category");
  return sortCategoriesInDisplayOrder(result);
}

function getWordExact4LineKey(word) {
  if (!word) return "";
  return `${(word.japanese || '').trim()}::${(word.english || '').trim()}::${(word.romaji || '').trim()}::${(word.kanji || '').trim()}`;
}

function getBothLessonsAndGenkisKeySet() {
  if (bothLessonsAndGenkisCache) return bothLessonsAndGenkisCache;

  const lessonKeys = new Set();
  const genkiKeys = new Set();

  const scanStore = (store) => {
    if (!store || typeof store !== 'object') return;
    for (const catKey in store) {
      if (!catKey || catKey === "Search Results" || catKey === "Search Results - Hard" ||
          catKey.startsWith("Search Results") || catKey === "Show All Words" ||
          catKey === "Same Meaning" || catKey === "Same Romaji" ||
          catKey === "Similar Words" || catKey === "Multi-Category View") {
        continue;
      }
      const grp = determineGroupForCategory(catKey);
      const isLesson = grp && grp.endsWith("Lessons");
      const isGenki = grp && grp.endsWith("Genki");
      if (!isLesson && !isGenki) continue;

      const list = store[catKey];
      if (!Array.isArray(list) || list.length === 0) continue;
      list.forEach(w => {
        if (!w || !w.japanese) return;
        const k = getWordExact4LineKey(w);
        if (isLesson) lessonKeys.add(k);
        if (isGenki) genkiKeys.add(k);
      });
    }
  };

  // Check both Custom Order and Original Order stores
  scanStore(currentWordsDb);
  scanStore(currentOriginalWordsDb);

  const both = new Set();
  lessonKeys.forEach(k => {
    if (genkiKeys.has(k)) both.add(k);
  });

  bothLessonsAndGenkisCache = both;
  return both;
}

function isWordPresentInBothLessonsAndGenkis(word) {
  if (!word || !word.japanese) return false;
  return getBothLessonsAndGenkisKeySet().has(getWordExact4LineKey(word));
}

function isWordVisible(word) {
  const group = currentSettings.activeDbGroup || "N5 Lessons";
  const isOthersGroup = group === "Others" || group.endsWith("Others");

  if (isOthersGroup) {
    // In "L5 and G5", hide vocab already present in at least one Lesson AND at least one Genki (Custom or Original Order)
    if (currentSettings.currentLesson === 'L5 and G5' && isWordPresentInBothLessonsAndGenkis(word)) {
      return false;
    }

    const hiddenGroups = currentSettings.othersHiddenGroups || [];
    if (hiddenGroups.length === 0) return true;

    // Check against Custom Order categories only (currentWordsDb)
    const cats = getAllCategoriesForWord(word, { customOnly: true });
    const matchedGroups = new Set();
    cats.forEach(c => {
      const grp = determineGroupForCategory(c);
      if (grp && grp !== "Others" && !grp.endsWith("Others")) {
        matchedGroups.add(grp);
      }
    });

    if (matchedGroups.size === 0) return true;
    return Array.from(matchedGroups).some(grp => !hiddenGroups.includes(grp));
  }

  // Hide Category Words applies ONLY in Custom Order
  if (isInOriginalOrder()) {
    return true;
  }

  const hiddenOthers = currentSettings.hiddenOthersCategories || [];
  if (hiddenOthers.length > 0) {
    const cats = getAllCategoriesForWord(word, { customOnly: true });
    if (cats.some(c => c !== currentSettings.currentLesson && hiddenOthers.includes(c))) {
      return false;
    }
  }

  // Legacy hiddenCategories support
  const legacyHidden = currentSettings.hiddenCategories || [];
  if (legacyHidden.length > 0) {
    const cats = getAllCategoriesForWord(word);
    if (cats.some(c => c !== currentSettings.currentLesson && legacyHidden.includes(c))) {
      return false;
    }
  }

  return true;
}

function updateOrderModeButtonsUI() {
  const isOthersDb = (currentSettings.activeDbGroup === "Others" || (currentSettings.activeDbGroup || "").endsWith("Others"));
  const cur = currentSettings.currentLesson || "";
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  const isVirtual = !cur || reserved.includes(cur) || cur.startsWith("Search Results");
  const inOrig = isInOriginalOrder();

  const btnToggleOrder = document.getElementById('btn-toggle-order');
  const btnMakeOriginal = document.getElementById('btn-make-original');
  const btnCreateCustom = document.getElementById('btn-create-custom-order');
  const btnEditShowOnly = document.getElementById('btn-edit-show-only');
  const btnHideCatWords = document.getElementById('btn-hide-category-words');
  const toggleGroupNH = document.getElementById('toggle-group-normal-hard');

  if (toggleGroupNH) {
    if (inOrig) {
      toggleGroupNH.classList.add('hidden');
      toggleGroupNH.style.display = 'none';
    } else {
      toggleGroupNH.classList.remove('hidden');
      toggleGroupNH.style.display = '';
    }
  }

  if (btnToggleOrder) {
    if (isOthersDb || isVirtual) {
      btnToggleOrder.classList.add('hidden');
      btnToggleOrder.style.display = 'none';
    } else {
      btnToggleOrder.classList.remove('hidden');
      btnToggleOrder.style.display = 'inline-flex';
      btnToggleOrder.textContent = inOrig ? 'Switch to Custom Order' : 'Original';
      btnToggleOrder.title = inOrig ? 'Switch back to Custom Order' : 'View Original Order';
    }
  }

  if (btnMakeOriginal) {
    if (isOthersDb || isVirtual) {
      btnMakeOriginal.classList.add('hidden');
      btnMakeOriginal.style.display = 'none';
    } else {
      btnMakeOriginal.classList.remove('hidden');
      btnMakeOriginal.style.display = 'inline-flex';
    }
  }

  if (btnCreateCustom) {
    if (isOthersDb || isVirtual) {
      btnCreateCustom.classList.add('hidden');
      btnCreateCustom.style.display = 'none';
    } else {
      btnCreateCustom.classList.remove('hidden');
      btnCreateCustom.style.display = 'inline-flex';
    }
  }

  if (btnEditShowOnly) {
    if (isOthersDb) {
      btnEditShowOnly.classList.remove('hidden');
      btnEditShowOnly.style.display = 'inline-flex';
    } else {
      btnEditShowOnly.classList.add('hidden');
      btnEditShowOnly.style.display = 'none';
    }
  }

  if (btnHideCatWords) {
    if (!isOthersDb && !inOrig && !isVirtual) {
      btnHideCatWords.classList.remove('hidden');
      btnHideCatWords.style.display = 'inline-flex';
    } else {
      btnHideCatWords.classList.add('hidden');
      btnHideCatWords.style.display = 'none';
    }
  }
}

function toggleOrderMode() {
  if (!isOriginalOrderSupported(currentSettings.activeDbGroup, currentSettings.currentLesson)) {
    showToast('"Others" database only supports Custom Order.', 'info');
    return;
  }
  const nextMode = isInOriginalOrder() ? 'custom' : 'original';
  currentSettings.activeOrderMode = nextMode;
  currentSettings.manualOrderMode = nextMode;
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveSettings();
  renderCards();
  showToast(`Switched to ${nextMode === 'original' ? 'Original Order' : 'Custom Order'}.`, 'info');
}

function openMakeOriginalModal() {
  const cur = currentSettings.currentLesson;
  if (!isOriginalOrderSupported(currentSettings.activeDbGroup, cur)) {
    showToast("Cannot make Original Order for this category.", "warning");
    return;
  }
  const startEl = document.getElementById('make-orig-start-cat');
  if (startEl) startEl.textContent = cleanCategoryNameForUI(cur);
  const countInput = document.getElementById('input-make-original-count');
  if (countInput) {
    if (!countInput.value || parseInt(countInput.value, 10) < 1) countInput.value = '5';
    updateMakeOriginalPreview();
  }
  openModal('modal-make-original');
  if (countInput) {
    setTimeout(() => { countInput.focus(); countInput.select(); }, 80);
  }
}

function updateMakeOriginalPreview() {
  const countInput = document.getElementById('input-make-original-count');
  const previewEl = document.getElementById('make-orig-preview');
  if (!countInput || !previewEl) return;
  const n = Math.max(1, parseInt(countInput.value, 10) || 1);
  const cats = getTargetCategoriesForCL(n).filter(c => getDatabaseForCategory(c) !== 'Others');
  previewEl.textContent = `Will mark ${cats.length} categor${cats.length === 1 ? 'y' : 'ies'} as Original Order: ${cats.map(cleanCategoryNameForUI).join(', ')}`;
}

function confirmMakeOriginalOrder() {
  const countInput = document.getElementById('input-make-original-count');
  const n = Math.max(1, parseInt(countInput ? countInput.value : '1', 10) || 1);
  const targetCats = getTargetCategoriesForCL(n).filter(c => getDatabaseForCategory(c) !== 'Others');
  if (targetCats.length === 0) {
    showToast("No valid categories selected to mark as Original Order.", "warning");
    return;
  }

  targetCats.forEach(cat => {
    const norm = Array.isArray(currentWordsDb[cat]) ? currentWordsDb[cat] : [];
    const hard = Array.isArray(currentWordsDb[cat + " - Hard"]) ? currentWordsDb[cat + " - Hard"] : [];
    currentOriginalWordsDb[cat] = [...norm, ...hard].map(w => ({
      japanese: w.japanese || "",
      english: w.english || "",
      romaji: w.romaji || "",
      kanji: w.kanji || "",
      tags: Array.isArray(w.tags) ? [...w.tags] : []
    }));
  });

  saveWords();
  saveSettings();
  closeActiveModal();
  renderCards();
  showToast(`Saved Original Order for ${targetCats.length} categor${targetCats.length === 1 ? 'y' : 'ies'}.`, 'success');
}

function getOrderedCategoriesForSpecificGroup(group) {
  const savedActive = currentSettings.activeDbGroup;
  let categories = [];
  const addRange = (prefix, s, e) => {
    for (let i = s; i <= e; i++) categories.push(`${prefix} ${String(i).padStart(2, '0')}`);
  };
  const addSuffix = (suffix) => {
    Object.keys(currentWordsDb).filter(k => !k.endsWith(" - Hard")).forEach(k => {
      if (k.endsWith(suffix) && !categories.includes(k)) categories.push(k);
    });
    (currentSettings.customCategories || []).forEach(c => {
      if (c.endsWith(suffix) && !categories.includes(c)) categories.push(c);
    });
  };

  if (group === "N5 Lessons") addRange("Lesson", 1, 25);
  else if (group === "N4 Lessons") addRange("Lesson", 26, 50);
  else if (group === "N3 Lessons") addRange("Lesson", 51, 75);
  else if (group === "N2 Lessons") addRange("Lesson", 76, 100);
  else if (group === "N1 Lessons") addRange("Lesson", 101, 125);
  else if (group === "N5 Extra") { addRange("Extra", 1, 25); addSuffix(" E5"); }
  else if (group === "N4 Extra") { addRange("Extra", 26, 50); addSuffix(" E4"); }
  else if (group === "N3 Extra") { addRange("Extra", 51, 75); addSuffix(" E3"); }
  else if (group === "N2 Extra") { addRange("Extra", 76, 100); addSuffix(" E2"); }
  else if (group === "N1 Extra") { addRange("Extra", 101, 125); addSuffix(" E1"); }
  else if (group === "N5 Genki") addRange("Genki", 1, 12);
  else if (group === "N4 Genki") addRange("Genki", 13, 23);
  else if (group === "Others") return getOthersDatabaseCategories();

  getGroupCustomCategories(group).forEach(c => {
    if (!categories.includes(c)) categories.push(c);
  });

  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[group];
  if (Array.isArray(customOrder) && customOrder.length > 0) {
    const orderMap = new Map();
    customOrder.forEach((cat, idx) => orderMap.set(cat, idx));
    categories.sort((a, b) => {
      const idxA = orderMap.has(a) ? orderMap.get(a) : 999999;
      const idxB = orderMap.has(b) ? orderMap.get(b) : 999999;
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  } else {
    categories.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }
  return categories;
}

function getAllPriorityCategoriesInSequence() {
  const seq = [];
  const pOrder = getPriorityOrder();
  pOrder.forEach(grp => {
    const cats = getOrderedCategoriesForSpecificGroup(grp);
    cats.forEach(c => seq.push({ group: grp, category: c }));
  });
  return seq;
}

function createCustomOrderFromOriginal() {
  const currentCat = currentSettings.currentLesson;
  if (!isOriginalOrderSupported(currentSettings.activeDbGroup, currentCat)) {
    showToast('"Others" database always uses Custom Order.', 'info');
    return;
  }

  const origWords = Array.isArray(currentOriginalWordsDb[currentCat]) ? currentOriginalWordsDb[currentCat] : [];
  if (origWords.length === 0) {
    showToast(`Original Order is empty for ${cleanCategoryNameForUI(currentCat)}.`, 'warning');
    return;
  }

  // Collect all words present in Custom Order (Normal + Hard) of categories BEFORE currentCat in Priority Order
  const seq = getAllPriorityCategoriesInSequence();
  const curIdx = seq.findIndex(item => item.category === currentCat);
  const previousWordKeys = new Set();

  if (curIdx > 0) {
    for (let i = 0; i < curIdx; i++) {
      const prevCat = seq[i].category;
      const normList = currentWordsDb[prevCat] || [];
      const hardList = currentWordsDb[prevCat + " - Hard"] || [];
      [...normList, ...hardList].forEach(w => {
        if (w && w.japanese && w.english) {
          previousWordKeys.add(`${w.japanese.trim().toLowerCase()}:::${w.english.trim().toLowerCase()}`);
        }
      });
    }
  }

  const createdList = [];
  let skippedCount = 0;
  origWords.forEach(w => {
    if (!w) return;
    const key = `${(w.japanese || "").trim().toLowerCase()}:::${(w.english || "").trim().toLowerCase()}`;
    if (previousWordKeys.has(key)) {
      skippedCount++;
    } else {
      createdList.push({
        japanese: w.japanese || "",
        english: w.english || "",
        romaji: w.romaji || "",
        kanji: w.kanji || "",
        tags: Array.isArray(w.tags) ? [...w.tags] : []
      });
    }
  });

  currentWordsDb[currentCat] = createdList;
  if (!Array.isArray(currentWordsDb[currentCat + " - Hard"])) {
    currentWordsDb[currentCat + " - Hard"] = [];
  }
  currentSettings.activeOrderMode = 'custom';
  currentSettings.manualOrderMode = 'custom';
  currentSettings.isHard = false;
  const normalRadio = document.getElementById('mode-normal');
  if (normalRadio) normalRadio.checked = true;
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];

  saveWords();
  saveSettings();
  renderCards();
  showToast(
    `Created Custom Order for ${cleanCategoryNameForUI(currentCat)}: ${createdList.length} added${skippedCount > 0 ? `, ${skippedCount} skipped (already in earlier lessons)` : ''}.`,
    'success'
  );
}

let priorityOrderWorkingList = [];

function renderPriorityOrderList() {
  const listEl = document.getElementById('priority-order-list');
  if (!listEl) return;
  listEl.innerHTML = "";

  priorityOrderWorkingList.forEach((grp, idx) => {
    const row = document.createElement('div');
    row.className = 'priority-order-item';

    const labelSpan = document.createElement('span');
    labelSpan.textContent = `${idx + 1}. ${grp}`;
    labelSpan.style.fontWeight = '600';
    labelSpan.style.fontSize = '0.9rem';

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '0.35rem';

    const btnUp = document.createElement('button');
    btnUp.type = 'button';
    btnUp.className = 'btn btn-secondary btn-small';
    btnUp.textContent = '▲';
    btnUp.disabled = (idx === 0);
    btnUp.addEventListener('click', () => {
      if (idx > 0) {
        const [moved] = priorityOrderWorkingList.splice(idx, 1);
        priorityOrderWorkingList.splice(idx - 1, 0, moved);
        renderPriorityOrderList();
      }
    });

    const btnDown = document.createElement('button');
    btnDown.type = 'button';
    btnDown.className = 'btn btn-secondary btn-small';
    btnDown.textContent = '▼';
    btnDown.disabled = (idx === priorityOrderWorkingList.length - 1);
    btnDown.addEventListener('click', () => {
      if (idx < priorityOrderWorkingList.length - 1) {
        const [moved] = priorityOrderWorkingList.splice(idx, 1);
        priorityOrderWorkingList.splice(idx + 1, 0, moved);
        renderPriorityOrderList();
      }
    });

    actions.appendChild(btnUp);
    actions.appendChild(btnDown);
    row.appendChild(labelSpan);
    row.appendChild(actions);
    listEl.appendChild(row);
  });
}

function openPriorityOrderModal() {
  priorityOrderWorkingList = [...getPriorityOrder()];
  renderPriorityOrderList();
  openModal('modal-priority-order');
}

function savePriorityOrderSettings() {
  currentSettings.priorityOrder = [...priorityOrderWorkingList];
  saveSettings();
  closeActiveModal();
  renderCards();
  showToast("Priority Order updated.", "success");
}

function getAllGroupVocabCounts() {
  const rows = [];
  let sumNormal = 0;
  let sumHard = 0;
  let sumTotal = 0;

  getPriorityOrder().forEach(grp => {
    const cats = getOrderedCategoriesForSpecificGroup(grp);
    let nCount = 0;
    let hCount = 0;
    cats.forEach(c => {
      nCount += Array.isArray(currentWordsDb[c]) ? currentWordsDb[c].length : 0;
      hCount += Array.isArray(currentWordsDb[c + " - Hard"]) ? currentWordsDb[c + " - Hard"].length : 0;
    });
    const tCount = nCount + hCount;
    sumNormal += nCount;
    sumHard += hCount;
    sumTotal += tCount;
    rows.push({ group: grp, normal: nCount, hard: hCount, total: tCount });
  });

  const othersCats = getOthersDatabaseCategories();
  let othersNormal = 0;
  let othersHard = 0;
  othersCats.forEach(c => {
    othersNormal += Array.isArray(currentWordsDb[c]) ? currentWordsDb[c].length : 0;
    othersHard += Array.isArray(currentWordsDb[c + " - Hard"]) ? currentWordsDb[c + " - Hard"].length : 0;
  });

  return {
    rows,
    totals: { normal: sumNormal, hard: sumHard, total: sumTotal },
    others: { group: "Others", normal: othersNormal, hard: othersHard, total: othersNormal + othersHard }
  };
}

function openAllCountsModal() {
  const container = document.getElementById('all-counts-table-container');
  if (!container) return;

  const data = getAllGroupVocabCounts();
  let html = `
    <table class="all-counts-table">
      <thead>
        <tr>
          <th>Group</th>
          <th class="num">Normal</th>
          <th class="num">Hard</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>
  `;

  data.rows.forEach(r => {
    html += `
        <tr>
          <td>${escapeHtml(r.group)}</td>
          <td class="num">${r.normal}</td>
          <td class="num">${r.hard}</td>
          <td class="num">${r.total}</td>
        </tr>
    `;
  });

  html += `
        <tr class="all-counts-total-row">
          <td>Total (Excluding Others)</td>
          <td class="num">${data.totals.normal}</td>
          <td class="num">${data.totals.hard}</td>
          <td class="num">${data.totals.total}</td>
        </tr>
        <tr class="all-counts-spacer-row">
          <td colspan="4"></td>
        </tr>
        <tr class="all-counts-others-row">
          <td>Others</td>
          <td class="num">${data.others.normal}</td>
          <td class="num">${data.others.hard}</td>
          <td class="num">${data.others.total}</td>
        </tr>
      </tbody>
    </table>
  `;

  container.innerHTML = html;
  openModal('modal-all-counts');
}

function renderOthersShowOnlyList() {
  const listEl = document.getElementById('others-show-only-list');
  if (!listEl) return;
  listEl.innerHTML = "";
  if (!Array.isArray(currentSettings.othersHiddenGroups)) currentSettings.othersHiddenGroups = [];

  getPriorityOrder().forEach(grp => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '0.5rem';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = `show-only-grp-${grp.replace(/\s+/g, '-')}`;
    cb.value = grp;
    cb.checked = !currentSettings.othersHiddenGroups.includes(grp);
    cb.addEventListener('change', () => {
      if (cb.checked) {
        currentSettings.othersHiddenGroups = currentSettings.othersHiddenGroups.filter(g => g !== grp);
      } else if (!currentSettings.othersHiddenGroups.includes(grp)) {
        currentSettings.othersHiddenGroups.push(grp);
      }
      saveSettings();
      renderCards();
    });

    const lbl = document.createElement('label');
    lbl.htmlFor = cb.id;
    lbl.textContent = grp;
    lbl.style.cursor = 'pointer';
    lbl.style.fontSize = '0.9rem';

    row.appendChild(cb);
    row.appendChild(lbl);
    listEl.appendChild(row);
  });
}

function openOthersShowOnlyModal() {
  renderOthersShowOnlyList();
  openModal('modal-others-show-only');
}

function renderHideCategoryWordsList() {
  const listEl = document.getElementById('hide-category-words-list');
  if (!listEl) return;
  listEl.innerHTML = "";
  if (!Array.isArray(currentSettings.hiddenOthersCategories)) currentSettings.hiddenOthersCategories = [];

  const othersCats = getOthersDatabaseCategories();
  othersCats.forEach(cat => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '0.5rem';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = `hide-other-cat-${cat.replace(/\s+/g, '-')}`;
    cb.value = cat;
    cb.checked = currentSettings.hiddenOthersCategories.includes(cat);
    cb.addEventListener('change', () => {
      if (cb.checked) {
        if (!currentSettings.hiddenOthersCategories.includes(cat)) {
          currentSettings.hiddenOthersCategories.push(cat);
        }
      } else {
        currentSettings.hiddenOthersCategories = currentSettings.hiddenOthersCategories.filter(c => c !== cat);
      }
      saveSettings();
      renderCards();
    });

    const lbl = document.createElement('label');
    lbl.htmlFor = cb.id;
    lbl.textContent = cleanCategoryNameForUI(cat);
    lbl.style.cursor = 'pointer';
    lbl.style.fontSize = '0.9rem';

    row.appendChild(cb);
    row.appendChild(lbl);
    listEl.appendChild(row);
  });
}

function openHideCategoryWordsModal() {
  if (isInOriginalOrder()) {
    showToast('"Hide Category Words" is only available in Custom Order.', 'info');
    return;
  }
  renderHideCategoryWordsList();
  openModal('modal-hide-category-words');
}

function populateHiddenCategoriesUI() {
  updateOrderModeButtonsUI();
}

function getCopiedCategoriesList(word) {
  if (!word || !word.japanese || !word.english) return [];
  const allCats = getAllCategoriesForWord(word);
  const currentCat = currentSettings.currentLesson;
  
  return allCats.filter(c => c !== currentCat);
}

let lastRemovedWordUndoAction = null;

function removeWordFromSpecificCategory(word, categoryName) {
  if (!word || !categoryName || !word.japanese || !word.english) return;
  
  const targetKey = getWordExact4LineKey(word);
  const preferOrig = isInOriginalOrder() && categoryName === currentSettings.currentLesson;
  const customDb = getActiveDb();
  const wordMatches = (w) => Boolean(w && w.japanese && getWordExact4LineKey(w) === targetKey);

  let isOrigRemoval = preferOrig;
  let db = preferOrig ? currentOriginalWordsDb : customDb;
  if (!preferOrig) {
    const inNorm = Array.isArray(customDb[categoryName]) && customDb[categoryName].some(wordMatches);
    const inHard = Array.isArray(customDb[categoryName + " - Hard"]) && customDb[categoryName + " - Hard"].some(wordMatches);
    if (!inNorm && !inHard && currentOriginalWordsDb && Array.isArray(currentOriginalWordsDb[categoryName]) && currentOriginalWordsDb[categoryName].some(wordMatches)) {
      db = currentOriginalWordsDb;
      isOrigRemoval = true;
    }
  }

  let removedCount = 0;
  let savedNormalIndex = -1;
  let savedNormalWord = null;
  let savedHardIndex = -1;
  let savedHardWord = null;
  
  // 1. Remove from normal/original list of category while capturing exact index
  if (Array.isArray(db[categoryName])) {
    savedNormalIndex = db[categoryName].findIndex(wordMatches);
    if (savedNormalIndex >= 0) {
      savedNormalWord = JSON.parse(JSON.stringify(db[categoryName][savedNormalIndex]));
      db[categoryName].splice(savedNormalIndex, 1);
      removedCount++;
    }
  }

  // 2. Remove from hard list of category if present (Custom Order only)
  const hardKey = categoryName + " - Hard";
  if (!isOrigRemoval && Array.isArray(db[hardKey])) {
    savedHardIndex = db[hardKey].findIndex(wordMatches);
    if (savedHardIndex >= 0) {
      savedHardWord = JSON.parse(JSON.stringify(db[hardKey][savedHardIndex]));
      db[hardKey].splice(savedHardIndex, 1);
      removedCount++;
    }
  }

  if (removedCount > 0) {
    // Record single-word undo state with exact positions
    lastRemovedWordUndoAction = {
      categoryName: categoryName,
      normalIndex: savedNormalIndex,
      savedNormalWord: savedNormalWord,
      hardIndex: savedHardIndex,
      savedHardWord: savedHardWord,
      wordDisplay: word.japanese,
      isOriginalOrder: isOrigRemoval
    };

    saveWords();
    clearAllStateCaches();
    renderCards();
    showToast(`Removed "${word.japanese}" from ${cleanCategoryNameForUI(categoryName)}. (Ctrl+Z to undo)`, 'success');
  } else {
    showToast(`Word was not found in ${cleanCategoryNameForUI(categoryName)}.`, 'info');
  }
}

function undoLastWordRemoval() {
  if (!lastRemovedWordUndoAction) {
    showToast("Nothing to undo.", "info");
    return;
  }

  const { categoryName, normalIndex, savedNormalWord, hardIndex, savedHardWord, wordDisplay, isOriginalOrder } = lastRemovedWordUndoAction;
  const db = isOriginalOrder ? currentOriginalWordsDb : currentWordsDb;
  let restored = false;

  // Restore into normal list at the exact previous position
  if (savedNormalWord && normalIndex >= 0) {
    if (!Array.isArray(db[categoryName])) {
      db[categoryName] = [];
    }
    const insertIdx = Math.min(normalIndex, db[categoryName].length);
    db[categoryName].splice(insertIdx, 0, savedNormalWord);
    restored = true;
  }

  // Restore into hard list at the exact previous position
  const hardKey = categoryName + " - Hard";
  if (savedHardWord && hardIndex >= 0) {
    if (!Array.isArray(db[hardKey])) {
      db[hardKey] = [];
    }
    const insertHardIdx = Math.min(hardIndex, db[hardKey].length);
    db[hardKey].splice(insertHardIdx, 0, savedHardWord);
    restored = true;
  }

  if (restored) {
    lastRemovedWordUndoAction = null; // Only single word change to be reverted
    saveWords();
    clearAllStateCaches();
    renderCards();
    showToast(`Restored "${wordDisplay}" back to ${cleanCategoryNameForUI(categoryName)}.`, 'success');
  } else {
    showToast("Failed to restore word.", "danger");
  }
}

function formatSingleKanjiInfo(kanjiChar) {
  if (!kanjiChar) return "";
  const nameMap = (typeof kanji_to_name_map !== 'undefined' && kanji_to_name_map) ? kanji_to_name_map : {};
  const altMap = (typeof kanji_to_alternative_map !== 'undefined' && kanji_to_alternative_map) ? kanji_to_alternative_map : {};
  const mainMeaning = nameMap[kanjiChar] || "";
  const alts = Array.isArray(altMap[kanjiChar])
    ? altMap[kanjiChar].filter(a => a && String(a).trim().length > 0)
    : [];
  if (!mainMeaning && alts.length === 0) return "";
  let info = mainMeaning;
  if (alts.length > 0) {
    info += (info ? " " : "") + `(${alts.join(", ")})`;
  }
  return `${kanjiChar} -> ${info}`;
}

function renderWordKanjiInfo(container, word) {
  if (!currentSettings.showKanjiInfo) return;
  const kanjis = getWordKanjis(word);
  if (!kanjis || kanjis.length === 0) return;

  const lines = kanjis.map(k => formatSingleKanjiInfo(k)).filter(Boolean);
  if (lines.length === 0) return;

  const infoDiv = document.createElement('div');
  infoDiv.className = 'card-kanji-info-list';

  lines.forEach(lineText => {
    const row = document.createElement('div');
    row.className = 'card-kanji-info-item';
    row.textContent = lineText;
    infoDiv.appendChild(row);
  });

  container.appendChild(infoDiv);
}

function renderWordCategoryTags(container, word) {
  if (currentSettings.showCategoryModeActive === false) return;
  const cats = sortCategoriesInDisplayOrder(getAllCategoriesForWord(word));
  if (cats.length === 0) return;

  const catsDiv = document.createElement('div');
  catsDiv.className = 'card-categories-list';

  cats.forEach(c => {
    const tagSpan = document.createElement('span');
    tagSpan.className = 'card-category-tag';
    
    const nameSpan = document.createElement('span');
    nameSpan.className = 'category-tag-name';
    nameSpan.textContent = cleanCategoryNameForUI(c);
    tagSpan.appendChild(nameSpan);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove-category-tag';
    removeBtn.innerHTML = '&times;';
    removeBtn.title = `Remove word from ${cleanCategoryNameForUI(c)}`;
    removeBtn.setAttribute('aria-label', `Remove from ${cleanCategoryNameForUI(c)}`);

    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      removeWordFromSpecificCategory(word, c);
    });

    tagSpan.title = `Double-click to view words in ${cleanCategoryNameForUI(c)} (Esc to close)`;

    // Double-click to show surrounding left and right words in this category
    tagSpan.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      e.preventDefault();
      showCategoryContextPopover(tagSpan, word, c);
    });

    tagSpan.appendChild(removeBtn);
    catsDiv.appendChild(tagSpan);
  });

  container.appendChild(catsDiv);
}

let categoryContextHoverTimer = null;

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCategoryWordsContext(word, categoryName) {
  if (!word || !categoryName) return null;
  const db = getActiveDb();
  if (!db) return null;

  const targetKey = getWordExact4LineKey(word);
  const cleanCat = cleanCategoryNameForUI(categoryName);

  let targetList = null;
  let isHard = false;
  let matchedCatKey = categoryName;
  const matchWord = (w) => Boolean(w && getWordExact4LineKey(w) === targetKey);

  // 0. If currently viewing category in Original Order, check Original Order first
  if (isInOriginalOrder() && categoryName === currentSettings.currentLesson && currentOriginalWordsDb && Array.isArray(currentOriginalWordsDb[categoryName])) {
    const idx = currentOriginalWordsDb[categoryName].findIndex(matchWord);
    if (idx !== -1) {
      targetList = currentOriginalWordsDb[categoryName];
      isHard = false;
      matchedCatKey = categoryName;
    }
  }

  // 1. If currently in Hard mode, check hard list first if available
  if (!targetList && currentSettings.isHard && Array.isArray(db[categoryName + " - Hard"])) {
    const idx = db[categoryName + " - Hard"].findIndex(matchWord);
    if (idx !== -1) {
      targetList = db[categoryName + " - Hard"];
      isHard = true;
      matchedCatKey = categoryName + " - Hard";
    }
  }

  // 2. Check standard normal list
  if (!targetList && Array.isArray(db[categoryName])) {
    const idx = db[categoryName].findIndex(matchWord);
    if (idx !== -1) {
      targetList = db[categoryName];
      isHard = false;
      matchedCatKey = categoryName;
    }
  }

  // 3. Check hard list as fallback if not in normal
  if (!targetList && Array.isArray(db[categoryName + " - Hard"])) {
    const idx = db[categoryName + " - Hard"].findIndex(matchWord);
    if (idx !== -1) {
      targetList = db[categoryName + " - Hard"];
      isHard = true;
      matchedCatKey = categoryName + " - Hard";
    }
  }

  // 4. Fallback to Original Order list for that category if not present in Custom Order
  if (!targetList && currentOriginalWordsDb && Array.isArray(currentOriginalWordsDb[categoryName])) {
    const idx = currentOriginalWordsDb[categoryName].findIndex(matchWord);
    if (idx !== -1) {
      targetList = currentOriginalWordsDb[categoryName];
      isHard = false;
      matchedCatKey = categoryName;
    }
  }

  if (!targetList) return null;

  const wordIdx = targetList.findIndex(matchWord);
  if (wordIdx === -1) return null;

  const leftStart = Math.max(0, wordIdx - 3);
  const leftWords = targetList.slice(leftStart, wordIdx);
  const targetWord = targetList[wordIdx];
  const rightEnd = Math.min(targetList.length, wordIdx + 1 + 3);
  const rightWords = targetList.slice(wordIdx + 1, rightEnd);

  return {
    categoryName,
    matchedCatKey,
    displayName: cleanCat,
    isHard,
    totalWords: targetList.length,
    wordIndex: wordIdx,
    leftStart,
    leftWords,
    targetWord,
    rightWords
  };
}

let lastCategoryContextPopoverOpenTime = 0;

function showCategoryContextPopover(targetEl, word, categoryName) {
  hideCategoryContextPopover();
  const context = getCategoryWordsContext(word, categoryName);
  if (!context) return;
  lastCategoryContextPopoverOpenTime = Date.now();

  const popover = document.createElement('div');
  popover.id = 'category-hover-context-popover';
  popover.className = 'category-hover-context-popover';

  const leftCount = context.leftWords.length;
  const rightCount = context.rightWords.length;
  const hardBadgeHtml = context.isHard ? `<span class="context-popover-badge-hard">Hard</span>` : '';

  let stripHtml = '';

  // 1. Left words
  context.leftWords.forEach((w, i) => {
    const pos = context.leftStart + i + 1;
    stripHtml += `
      <div class="context-word-chip context-word-side">
        <div class="context-chip-tag">#${pos}</div>
        <div class="context-chip-jp">${escapeHtml(w.japanese || '')}</div>
        ${w.kanji && w.kanji !== w.japanese ? `<div class="context-chip-kanji">${escapeHtml(w.kanji)}</div>` : ''}
        <div class="context-chip-eng">${escapeHtml(w.english || '')}</div>
        ${w.romaji ? `<div class="context-chip-romaji">${escapeHtml(w.romaji)}</div>` : ''}
      </div>
      <div class="context-arrow">&rarr;</div>
    `;
  });

  // 2. Current target word
  const curPos = context.wordIndex + 1;
  const curWord = context.targetWord;
  stripHtml += `
    <div class="context-word-chip context-word-current">
      <div class="context-chip-tag context-tag-current">&#9733; Current (#${curPos})</div>
      <div class="context-chip-jp context-jp-current">${escapeHtml(curWord.japanese || '')}</div>
      ${curWord.kanji && curWord.kanji !== curWord.japanese ? `<div class="context-chip-kanji">${escapeHtml(curWord.kanji)}</div>` : ''}
      <div class="context-chip-eng context-eng-current">${escapeHtml(curWord.english || '')}</div>
      ${curWord.romaji ? `<div class="context-chip-romaji">${escapeHtml(curWord.romaji)}</div>` : ''}
    </div>
  `;

  // 3. Right words
  context.rightWords.forEach((w, i) => {
    const pos = context.wordIndex + 1 + i + 1;
    stripHtml += `
      <div class="context-arrow">&rarr;</div>
      <div class="context-word-chip context-word-side">
        <div class="context-chip-tag">#${pos}</div>
        <div class="context-chip-jp">${escapeHtml(w.japanese || '')}</div>
        ${w.kanji && w.kanji !== w.japanese ? `<div class="context-chip-kanji">${escapeHtml(w.kanji)}</div>` : ''}
        <div class="context-chip-eng">${escapeHtml(w.english || '')}</div>
        ${w.romaji ? `<div class="context-chip-romaji">${escapeHtml(w.romaji)}</div>` : ''}
      </div>
    `;
  });

  popover.innerHTML = `
    <div class="context-popover-header">
      <div class="context-popover-title-row">
        <span class="context-popover-icon">&#128194;</span>
        <span class="context-popover-catname">${escapeHtml(context.displayName)}</span>
        ${hardBadgeHtml}
        <span class="context-popover-sub">Category Sequence Preview</span>
      </div>
      <div class="context-popover-counter">
        Word <strong>#${curPos}</strong> of ${context.totalWords} (${leftCount} left &bull; ${rightCount} right)
        <button type="button" class="context-popover-close-btn" title="Close (Esc)" aria-label="Close (Esc)">&times;</button>
      </div>
    </div>
    <div class="context-popover-strip">
      ${stripHtml}
    </div>
  `;

  document.body.appendChild(popover);

  popover.addEventListener('click', (e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
  });

  const closeBtn = popover.querySelector('.context-popover-close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      hideCategoryContextPopover();
    });
  }

  // Position relative to targetEl
  if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
    const rect = targetEl.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();

    let left = rect.left + (rect.width / 2) - (popRect.width / 2);
    left = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, left));

    let top = rect.top - popRect.height - 10;
    if (top < 10) {
      top = rect.bottom + 10;
    }
    if (typeof window !== 'undefined' && window.innerHeight && top + popRect.height > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - popRect.height - 10);
    }

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }
}

function startCategoryContextHover(targetEl, word, categoryName, delayMs = 4000) {
  cancelCategoryContextHover();
  categoryContextHoverTimer = setTimeout(() => {
    showCategoryContextPopover(targetEl, word, categoryName);
  }, delayMs);
}

function cancelCategoryContextHover() {
  if (categoryContextHoverTimer) {
    clearTimeout(categoryContextHoverTimer);
    categoryContextHoverTimer = null;
  }
  hideCategoryContextPopover();
}

function hideCategoryContextPopover() {
  if (categoryContextHoverTimer) {
    clearTimeout(categoryContextHoverTimer);
    categoryContextHoverTimer = null;
  }
  const el = document.getElementById('category-hover-context-popover');
  if (el) el.remove();
}

if (typeof window !== 'undefined') {
  // ESC key dismisses the category words popover
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Esc') {
      const pop = document.getElementById('category-hover-context-popover');
      if (pop) {
        e.preventDefault();
        e.stopPropagation();
        hideCategoryContextPopover();
      }
    }
  }, true);

  // Click outside closes the category words popover
  window.addEventListener('click', (e) => {
    const pop = document.getElementById('category-hover-context-popover');
    if (!pop) return;
    const isInsidePop = (typeof pop.contains === 'function') ? pop.contains(e.target) : false;
    if (!isInsidePop) {
      hideCategoryContextPopover();
    }
  });
}

function updateAppHeaderTitle() {
  const headerTitle = document.getElementById('app-header-title') || document.querySelector('.logo-area h1');
  if (headerTitle) {
    headerTitle.textContent = "N5 Vocab";
  }
  const btnClipboard = document.getElementById('btn-clipboard');
  if (btnClipboard && typeof getActiveDatabaseId === 'function') {
    const dbId = getActiveDatabaseId();
    btnClipboard.title = `Copy ${dbId} vocabulary configuration (${dbId}.js) to clipboard`;
  }
}

// Redraw vocabulary grid from memory state
function renderCards() {
  updateAppHeaderTitle();
  if (currentSettings.currentLesson !== "Search Results") {
    const selectLesson = document.getElementById('select-lesson');
    if (selectLesson) {
      for (let i = 0; i < selectLesson.options.length; i++) {
        if (selectLesson.options[i].value === "Search Results") {
          selectLesson.remove(i);
          const db = getActiveDb();
          delete db["Search Results"];
          delete db["Search Results - Hard"];
          break;
        }
      }
    }
  }

  console.log('render cards caleld');
  const container = document.getElementById('vocab-grid');
  const emptyState = document.getElementById('empty-state');
  if (!container) return;

  // Reset grid class name
  container.className = "vocab-grid";

  // Update Statistics UI
  const lessonKey = currentSettings.currentLesson;
  const origModeActive = isInOriginalOrder();
  let normalCount = 0;
  let hardCount = 0;
  const db = getActiveDb();

  const isMultiCat = (lessonKey === 'Multi-Category View');

  if (isMultiCat) {
    const multiWords = getActiveWords();
    normalCount = multiWords.filter(w => w._sourceMode === 'normal').length;
    hardCount = multiWords.filter(w => w._sourceMode === 'hard').length;
  } else if (origModeActive) {
    normalCount = (currentOriginalWordsDb[lessonKey] || []).length;
    hardCount = 0;
  } else if (lessonKey === 'Show All Words' || lessonKey === 'Same Meaning' || lessonKey === 'Same Romaji') {
    normalCount = getActiveWords().length;
    hardCount = 0;
  } else {
    normalCount = db[lessonKey] ? db[lessonKey].length : 0;
    const hardKey = lessonKey + " - Hard";
    hardCount = db[hardKey] ? db[hardKey].length : 0;
  }
  const selectedCount = currentSettings.selectedWordIndices.length;

  const statLesson = document.getElementById('stat-current-lesson');
  const statGroupTotal = document.getElementById('stat-group-total');
  const statGroupCompleted = document.getElementById('stat-group-completed');
  const statGroupRemaining = document.getElementById('stat-group-remaining');
  const statTotal = document.getElementById('stat-total-words');
  const statNormal = document.getElementById('stat-normal-count');
  const statHard = document.getElementById('stat-hard-count');
  const statHardWrapper = document.getElementById('stat-hard-wrapper');
  const statOrderMode = document.getElementById('stat-order-mode');
  const statSelected = document.getElementById('stat-selected-count');
  const statSelectedItem = document.getElementById('stat-selected-item');

  const statLabelLesson = document.getElementById('stat-label-lesson');

  if (statLabelLesson) {
    statLabelLesson.textContent = isMultiCat ? "Multi-Cat:" : "Category:";
  }

  if (statLesson) {
    if (isMultiCat) {
      const cfg = currentSettings.multiCategoryConfig;
      const catCount = (cfg && Array.isArray(cfg.categories)) ? cfg.categories.length : 0;
      statLesson.textContent = `${catCount} Categories`;
    } else if (lessonKey === 'Search Results') {
      const searchInput = document.getElementById('global-search-input');
      const sq = searchInput ? searchInput.value.trim() : '';
      statLesson.textContent = isSingleKanjiSearch(sq) ? `Kanji: ${sq}` : cleanCategoryNameForUI(lessonKey);
    } else {
      statLesson.textContent = cleanCategoryNameForUI(lessonKey);
    }
  }

  // Group-level Total, Completed (left categories), Remaining (current + right categories) for EVERY group
  const orderedGroupCats = getOrderedCategoriesForActiveGroup();
  const getCatCountForProgress = (cat) => {
    if (origModeActive) {
      return Array.isArray(currentOriginalWordsDb[cat]) ? currentOriginalWordsDb[cat].length : 0;
    }
    const nLen = Array.isArray(db[cat]) ? db[cat].length : 0;
    const hLen = Array.isArray(db[cat + " - Hard"]) ? db[cat + " - Hard"].length : 0;
    return nLen + hLen;
  };
  let groupTotalWords = 0;
  let completedWordsCount = 0;
  let remainingWordsCount = 0;
  const curCatIdx = orderedGroupCats.indexOf(lessonKey);
  orderedGroupCats.forEach((cat, idx) => {
    const cnt = getCatCountForProgress(cat);
    groupTotalWords += cnt;
    if (curCatIdx >= 0) {
      if (idx < curCatIdx) {
        completedWordsCount += cnt;
      } else {
        remainingWordsCount += cnt;
      }
    }
  });
  if (curCatIdx < 0) {
    remainingWordsCount = groupTotalWords;
  }

  if (statGroupTotal) statGroupTotal.textContent = groupTotalWords;
  if (statGroupCompleted) statGroupCompleted.textContent = completedWordsCount;
  if (statGroupRemaining) statGroupRemaining.textContent = remainingWordsCount;

  if (statTotal) statTotal.textContent = normalCount + hardCount;
  if (statNormal) statNormal.textContent = normalCount;
  if (statHard) statHard.textContent = hardCount;
  if (statHardWrapper) statHardWrapper.style.display = origModeActive ? 'none' : 'flex';
  if (statOrderMode) {
    const orderSupported = isOriginalOrderSupported(currentSettings.activeDbGroup, lessonKey);
    statOrderMode.textContent = !orderSupported ? 'Custom' : (origModeActive ? 'Original' : 'Custom');
  }
  if (statSelected) statSelected.textContent = selectedCount;

  const labelHard = document.querySelector('label[for="mode-hard"]');
  const statHardElem = document.getElementById('stat-hard-count');
  const statHardItem = statHardElem ? (statHardElem.closest ? statHardElem.closest('.stat-item') : statHardElem.parentElement) : null;

  if (labelHard) {
    labelHard.classList.remove('hard-has-words');
    labelHard.style.color = '';
  }
  if (statHardItem) {
    statHardItem.classList.remove('hard-has-words');
  }

  if (statSelectedItem) {
    if (currentSettings.isSelectionModeActive) {
      statSelectedItem.classList.remove('hidden');
    } else {
      statSelectedItem.classList.add('hidden');
    }
  }

  // Record category navigation for Alt+Left / Alt+Right
  recordCategoryNavigation(currentSettings.currentLesson, currentSettings.activeDbGroup, currentSettings.isHard);

  const isShowAll = (lessonKey === 'Show All Words');
  const isSimilar = (lessonKey === 'Similar Words');
  const isSameMeaning = (lessonKey === 'Same Meaning');
  const isSameRomaji = (lessonKey === 'Same Romaji');

  // Toggle controls display (hide Normal/Hard in Original Order since Original Order is a single list)
  const toggleGroup = document.querySelector('.toggle-group');
  const managementPanel = document.querySelector('.management-panel');
  if (toggleGroup) toggleGroup.style.display = (origModeActive || isShowAll || isSimilar || isSameMeaning || isSameRomaji || isMultiCat) ? 'none' : 'flex';
  if (managementPanel) managementPanel.style.display = (isShowAll || isSimilar || isSameMeaning || isSameRomaji) ? 'none' : 'flex';
  updateOrderModeButtonsUI();
  updateQuickLgeButtons();

  if (isSimilar) {
    if (emptyState) emptyState.classList.add('hidden');
    container.classList.remove('hidden');
    renderSimilarWordsGroups();
    return;
  }

  const words = getActiveWords();
  container.innerHTML = "";

  if (words.length === 0) {
    container.classList.add('hidden');
    emptyState.classList.remove('hidden');
    updateManagementButtons();
    return;
  }

  container.classList.remove('hidden');
  emptyState.classList.add('hidden');

  const isSpecialMode = Boolean(currentSettings.specialMode);
  if (isSpecialMode) {
    container.className = "vocab-grid special-mode";
  }

  const createCardForWord = (word, idx, specialRole = null, isSpecialRowStart = false) => {
    const card = document.createElement('div');
    if (specialRole === 'romaji') {
      card.className = 'vocab-card special-card special-romaji-card';
    } else if (specialRole === 'english') {
      card.className = 'vocab-card special-card special-english-card' + (isSpecialRowStart ? ' special-row-start' : '');
    } else {
      card.className = `vocab-card mode-${currentSettings.displayMode}`;
      if (currentSettings.displayMode === 'custom' && currentSettings.customDisplayConfig && currentSettings.customDisplayConfig.fontScale) {
        if (card.style && typeof card.style.setProperty === 'function') card.style.setProperty('--custom-font-scale', currentSettings.customDisplayConfig.fontScale);
      }
    }
    card.setAttribute('role', 'option');
    card.setAttribute('tabindex', '0');
    card.setAttribute('data-index', idx);
    if (specialRole) {
      card.setAttribute('data-special-role', specialRole);
    }

    if (lessonKey !== 'Show All Words' && lessonKey !== 'Similar Words' && lessonKey !== 'Same Meaning' && lessonKey !== 'Same Romaji' && lessonKey !== 'Multi-Category View') {
      card.setAttribute('draggable', 'true');
      
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', idx);
        card.classList.add('dragging');
      });
      
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        document.querySelectorAll('.vocab-card').forEach(c => c.classList.remove('drag-over'));
      });
      
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
      });
      
      card.addEventListener('dragenter', (e) => {
        e.preventDefault();
        card.classList.add('drag-over');
      });
      
      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });
      
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
        const toIdx = idx;
        if (!isNaN(fromIdx) && fromIdx !== toIdx) {
          reorderWords(fromIdx, toIdx);
        }
      });
    }

    // Calculate completed / remaining count in category for hover display
    const completedCount = idx + 1;
    const remainingCount = Math.max(0, words.length - completedCount);
    const hoverProgressText = `(${completedCount}/${remainingCount})`;

    // Set hover progress & categories tooltip on hover
    const copiedCats = getCopiedCategoriesList(word);
    if (copiedCats.length > 0) {
      card.setAttribute('title', `${hoverProgressText}\nCopied to:\n` + copiedCats.map(c => `• ${cleanCategoryNameForUI(c)}`).join('\n'));
      card.classList.add('atleast-one-category');
    } else {
      card.setAttribute('title', hoverProgressText);
    }
    
    // Focused State
    if (idx === currentSettings.focusedWordIndex) {
      card.classList.add('focused');
    }
    // Selected State
    if (currentSettings.selectedWordIndices.includes(idx)) {
      card.classList.add('selected');
    }

    // Kanji Presence check (red outline if Kanji is same as Japanese or missing)
    if (!word.kanji || word.kanji === word.japanese) {
      card.classList.add('no-kanji');
    } else {
      card.classList.remove('no-kanji');
    }

    // Flag Badge display
    const wKey = getWordKey(word);
    const flagCount = currentSettings.flagCounts[wKey] || 0;
    if (flagCount > 0) {
      const badge = document.createElement('div');
      badge.className = 'card-badge';
      badge.innerHTML = `
        <svg viewBox="0 0 24 24" width="10" height="10"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path></svg>
        <span>${flagCount}</span>
      `;
      card.appendChild(badge);
    }

    // Card Content elements
    if (specialRole === 'romaji') {
      const romajiDiv = document.createElement('div');
      romajiDiv.className = 'card-romaji';
      romajiDiv.textContent = word.romaji || '';
      card.appendChild(romajiDiv);
    } else if (specialRole === 'english') {
      const enDiv = document.createElement('div');
      enDiv.className = 'card-english';
      enDiv.textContent = word.english || '';
      card.appendChild(enDiv);
    } else if (currentSettings.displayMode === 'custom') {
      renderCustomWordLines(card, word, currentSettings.customDisplayConfig);
    } else {
      const jpDiv = document.createElement('div');
      jpDiv.className = 'card-japanese';
      jpDiv.textContent = word.japanese;

      const enDiv = document.createElement('div');
      enDiv.className = 'card-english';
      enDiv.textContent = word.english;

      const romajiDiv = document.createElement('div');
      romajiDiv.className = 'card-romaji';
      romajiDiv.textContent = word.romaji;

      const kanjiDiv = document.createElement('div');
      kanjiDiv.className = 'card-kanji';
      kanjiDiv.textContent = word.kanji || word.japanese;

      card.appendChild(jpDiv);
      card.appendChild(enDiv);
      card.appendChild(romajiDiv);
      card.appendChild(kanjiDiv);
    }

    if (!specialRole) {
      renderWordKanjiInfo(card, word);

      renderWordCategoryTags(card, word);

      if (isMultiCat && word._sourceCategory) {
        const sourceTag = document.createElement('div');
        sourceTag.className = 'card-multi-source-tag';
        const sCat = document.createElement('span');
        sCat.className = 'source-cat';
        sCat.textContent = cleanCategoryNameForUI(word._sourceCategory);
        const sMode = document.createElement('span');
        sMode.className = `source-mode mode-${word._sourceMode || 'normal'}`;
        sMode.textContent = (word._sourceMode === 'hard') ? 'Hard' : 'Normal';
        sourceTag.appendChild(sCat);
        sourceTag.appendChild(sMode);
        card.insertBefore(sourceTag, card.firstChild);
      }

      // Render Tags if present
      if (word.tags && Array.isArray(word.tags) && word.tags.length > 0) {
        const tagsContainer = document.createElement('div');
        tagsContainer.className = 'card-tags-container';
        word.tags.forEach(tag => {
          if (tag && tag.trim()) {
            const tagPill = document.createElement('span');
            tagPill.className = 'card-tag-pill';
            tagPill.textContent = tag.trim();
            tagsContainer.appendChild(tagPill);
          }
        });
        if (tagsContainer.children.length > 0) {
          card.appendChild(tagsContainer);
        }
      }
    }

    // Info / Points Overlay Button (Top Right Corner)
    const pointsData = getPointsForWord(word);
    if (pointsData && pointsData.length > 0) {
      card.classList.add('has-info-btn');
      const btnInfo = document.createElement('button');
      btnInfo.className = 'btn-card-info';
      btnInfo.title = pointsData.length > 1 ? `View Notes & Comparisons (${pointsData.length})` : 'View Notes & Comparison';
      btnInfo.innerHTML = `
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
      `;
      btnInfo.addEventListener('click', (e) => {
        e.stopPropagation();
        openPointsInfoModal(pointsData, word);
      });
      card.appendChild(btnInfo);
    }

    if (!specialRole && lessonKey === 'Search Results') {
      const searchInput = document.getElementById('global-search-input');
      const sq = searchInput ? searchInput.value.trim() : '';
      if (isSingleKanjiSearch(sq)) {
        const meta = getWordKanjiMeta(word, sq);
        const kanjiTag = document.createElement('div');
        kanjiTag.className = 'card-kanji-search-tag';
        const hasInfo = pointsData && pointsData.length > 0;
        kanjiTag.style.cssText = `position: absolute; top: 6px; ${hasInfo ? 'right: 32px;' : 'right: 8px;'} font-size: 0.72rem; font-weight: 600; padding: 2px 6px; border-radius: 4px; pointer-events: none; z-index: 2;`;
        if (meta.otherCount === 0) {
          kanjiTag.style.background = 'rgba(34, 197, 94, 0.15)';
          kanjiTag.style.color = '#22c55e';
          kanjiTag.textContent = `Only ${sq}`;
        } else {
          kanjiTag.style.background = 'rgba(99, 102, 241, 0.15)';
          kanjiTag.style.color = '#6366f1';
          kanjiTag.textContent = `+${meta.otherCount} (${meta.otherKanjis.join('')})`;
        }
        card.appendChild(kanjiTag);
      }
    }

    // Edit Pen Button Overlay (Top Left Corner)
    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-card-edit';
    btnEdit.title = 'Edit Word';
    btnEdit.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
    `;
    btnEdit.addEventListener('click', (e) => {
      e.stopPropagation();
      openWordEditModal(currentSettings.currentLesson, idx);
    });
    card.appendChild(btnEdit);

    // Hover Progress Pill Overlay (Completed / Left in Category)
    const hoverProgressBadge = document.createElement('div');
    hoverProgressBadge.className = 'card-hover-progress';
    hoverProgressBadge.textContent = hoverProgressText;
    card.appendChild(hoverProgressBadge);

    // Card Event Listeners
    card.addEventListener('click', (e) => {
      stopSpeech();
      handleCardClick(idx, e);
    });

    return card;
  };

  if (isSpecialMode) {
    const SPECIAL_ROW_SIZE = 5;
    for (let start = 0; start < words.length; start += SPECIAL_ROW_SIZE) {
      const chunk = words.slice(start, start + SPECIAL_ROW_SIZE);
      chunk.forEach((word, offset) => {
        container.appendChild(createCardForWord(word, start + offset, 'romaji', false));
      });
      chunk.forEach((word, offset) => {
        container.appendChild(createCardForWord(word, start + offset, 'english', offset === 0));
      });
    }
  } else {
    words.forEach((word, idx) => {
      container.appendChild(createCardForWord(word, idx, null, false));
    });
  }

  updateManagementButtons();
  updateQuickLgeButtons();
}

// Card Click selection handler
function handleCardClick(index, event) {
  const words = getActiveWords();
  if (index < 0 || index >= words.length) return;

  let selected = [...currentSettings.selectedWordIndices];

  if (currentSettings.isSelectionModeActive) {
    if (isMobileDevice()) {
      // Toggle selection on tap (mobile behaves like Ctrl+Click)
      if (selected.includes(index)) {
        selected = selected.filter(i => i !== index);
      } else {
        selected.push(index);
      }
    } else {
      // Desktop behaviors
      if (event.shiftKey) {
        if (selected.length === 0) {
          // Select range from 0 to index
          for (let i = 0; i <= index; i++) {
            selected.push(i);
          }
        } else {
          // Find closest selected index to calculate selection range
          let closestIndex = selected[0];
          let minDiff = Math.abs(index - closestIndex);
          for (let i = 1; i < selected.length; i++) {
            const diff = Math.abs(index - selected[i]);
            if (diff < minDiff) {
              minDiff = diff;
              closestIndex = selected[i];
            }
          }
          
          const start = Math.min(closestIndex, index);
          const end = Math.max(closestIndex, index);
          for (let i = start; i <= end; i++) {
            if (!selected.includes(i)) {
              selected.push(i);
            }
          }
        }
      } else if (event.ctrlKey) {
        if (selected.includes(index)) {
          selected = selected.filter(i => i !== index);
        } else {
          selected.push(index);
        }
      } else {
        selected = [index];
      }
    }
  } else {
    // Selection mode is inactive, treat as standard single click
    selected = [index];
  }

  currentSettings.selectedWordIndices = selected;
  currentSettings.focusedWordIndex = index;
  saveSettings();
  renderCards();

  // Speak Japanese of selected card
  speakText(cleanJapaneseSpeakText(words[index].japanese), 'ja');
}

// Enable/Disable reordering and list modification buttons
function updateManagementButtons() {
  const hasSelection = currentSettings.selectedWordIndices.length > 0;
  const isHardMode = currentSettings.isHard;

  document.getElementById('btn-move-to-hard').disabled = !hasSelection || isHardMode;
  document.getElementById('btn-move-to-normal').disabled = !hasSelection || !isHardMode;
  document.getElementById('btn-move-up').disabled = !hasSelection;
  document.getElementById('btn-move-down').disabled = !hasSelection;
  document.getElementById('btn-delete').disabled = !hasSelection;
  
  const btnCopyTo = document.getElementById('btn-copy-to');
  if (btnCopyTo) {
    btnCopyTo.disabled = !hasSelection;
  }

  const btnMoveToCategory = document.getElementById('btn-move-to-category');
  if (btnMoveToCategory) {
    btnMoveToCategory.disabled = !hasSelection;
  }

  const btnAddTagsSelected = document.getElementById('btn-add-tags-selected');
  if (btnAddTagsSelected) {
    btnAddTagsSelected.disabled = !hasSelection;
  }
}

// Add tags to all currently selected words
function addTagsToSelectedWords() {
  const selectedIndices = currentSettings.selectedWordIndices || [];
  const activeWords = getActiveWords();
  const selectedWords = selectedIndices.map(idx => activeWords[idx]).filter(Boolean);

  if (selectedWords.length === 0) {
    showToast("No words selected. Please select words first.", "warning");
    return;
  }

  const tagInput = prompt(`Add tags for ${selectedWords.length} selected word(s) (comma-separated):`);
  if (tagInput === null) return;
  const tagsToAdd = tagInput.split(',').map(t => t.trim()).filter(t => t.length > 0);
  if (tagsToAdd.length === 0) return;

  const targetList = isInOriginalOrder() ? currentOriginalWordsDb : getActiveDb();
  const curCatOnly = isInOriginalOrder() ? currentSettings.currentLesson : null;

  selectedWords.forEach(targetWord => {
    for (const key in targetList) {
      if (curCatOnly && key !== curCatOnly) continue;
      const list = targetList[key] || [];
      list.forEach(w => {
        if (w.japanese === targetWord.japanese && w.english === targetWord.english) {
          if (!Array.isArray(w.tags)) w.tags = [];
          tagsToAdd.forEach(tag => {
            if (!w.tags.some(existing => existing.toLowerCase() === tag.toLowerCase())) {
              w.tags.push(tag);
            }
          });
        }
      });
    }
  });

  saveWords();
  saveSettings();
  populateTagFilterDropdown();
  renderCards();
  showToast(`Added tags to ${selectedWords.length} word(s).`, "success");
}

// ==========================================================================
// CARD NAVIGATION & ACTIONS
// ==========================================================================

function updateActiveRowHighlight() {
  // Row highlighting disabled per user request
}

function handleUpDownArrow(direction, isShift = false) {
  if (isShift) {
    navigateGridRow(direction);
  } else if (currentSettings.isSelectionModeActive) {
    if (direction === 'down') {
      moveSelectedDown();
    } else {
      moveSelectedUp();
    }
  } else {
    navigateFocus(direction === 'down' ? 'next' : 'prev');
  }
}

function handleLeftRightArrow(direction, isShift = false) {
  if (isShift) {
    navigateActiveGroup(direction === 'right' ? 'next' : 'prev');
  } else if (currentSettings.isSelectionModeActive) {
    if (direction === 'right') {
      moveSelectedDown();
    } else {
      moveSelectedUp();
    }
  } else {
    navigateFocus(direction === 'right' ? 'next' : 'prev');
  }
}

function navigateGridRow(direction) {
  const cards = Array.from(document.querySelectorAll('#vocab-grid .vocab-card'));
  if (cards.length === 0) return;
  
  stopSpeech();

  const rows = [];
  let currentRow = [];
  let lastTop = null;
  
  cards.forEach(card => {
    const top = card.offsetTop;
    if (lastTop === null || Math.abs(top - lastTop) <= 12) {
      currentRow.push(card);
      if (lastTop === null) lastTop = top;
    } else {
      rows.push(currentRow);
      currentRow = [card];
      lastTop = top;
    }
  });
  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  let currentWordIdx = currentSettings.focusedWordIndex;
  let activeRowIdx = 0;
  let activeColIdx = 0;
  let matchedByActiveEl = false;

  if (document.activeElement) {
    for (let r = 0; r < rows.length; r++) {
      const cIdx = rows[r].indexOf(document.activeElement);
      if (cIdx >= 0) {
        activeRowIdx = r;
        activeColIdx = cIdx;
        matchedByActiveEl = true;
        break;
      }
    }
  }

  if (!matchedByActiveEl && currentWordIdx >= 0) {
    for (let r = 0; r < rows.length; r++) {
      const cIdx = rows[r].findIndex(c => parseInt(c.getAttribute('data-index'), 10) === currentWordIdx);
      if (cIdx >= 0) {
        activeRowIdx = r;
        activeColIdx = cIdx;
        break;
      }
    }
  }

  let targetRowIdx = activeRowIdx;
  if (direction === 'down' || direction === 'next') {
    targetRowIdx = Math.min(rows.length - 1, activeRowIdx + 1);
  } else if (direction === 'up' || direction === 'prev') {
    targetRowIdx = Math.max(0, activeRowIdx - 1);
  }

  const targetRow = rows[targetRowIdx];
  const targetColIdx = Math.min(activeColIdx, targetRow.length - 1);
  const targetCard = targetRow[targetColIdx];
  const targetWordIdx = parseInt(targetCard.getAttribute('data-index'), 10);

  currentSettings.focusedWordIndex = targetWordIdx;
  if (!currentSettings.isSelectionModeActive) {
    currentSettings.selectedWordIndices = [targetWordIdx];
  }

  cards.forEach(c => c.classList.remove('focused', 'row-active'));
  targetCard.classList.add('focused');
  targetCard.focus();
  targetCard.scrollIntoView({ behavior: 'smooth', block: 'start' });

  saveSettings();
  const activeWords = getActiveWords();
  if (activeWords[targetWordIdx]) {
    speakText(cleanJapaneseSpeakText(activeWords[targetWordIdx].japanese), 'ja');
  }
}

function selectRowCardByNumber(digit) {
  const cards = Array.from(document.querySelectorAll('#vocab-grid .vocab-card'));
  if (cards.length === 0) return;

  stopSpeech();

  const rows = [];
  let currentRow = [];
  let lastTop = null;
  
  cards.forEach(card => {
    const top = card.offsetTop;
    if (lastTop === null || Math.abs(top - lastTop) <= 12) {
      currentRow.push(card);
      if (lastTop === null) lastTop = top;
    } else {
      rows.push(currentRow);
      currentRow = [card];
      lastTop = top;
    }
  });
  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  let currentWordIdx = currentSettings.focusedWordIndex;
  let activeRowIdx = 0;
  if (currentWordIdx >= 0) {
    for (let r = 0; r < rows.length; r++) {
      const cIdx = rows[r].findIndex(c => parseInt(c.getAttribute('data-index'), 10) === currentWordIdx);
      if (cIdx >= 0) {
        activeRowIdx = r;
        break;
      }
    }
  }

  const targetRow = rows[activeRowIdx];
  const cardColIdx = digit - 1; // 1-based to 0-based
  if (cardColIdx < 0 || cardColIdx >= targetRow.length) {
    showToast(`No item ${digit} in active row (${targetRow.length} item${targetRow.length > 1 ? 's' : ''})`, 'info');
    return;
  }

  const targetCard = targetRow[cardColIdx];
  const targetWordIdx = parseInt(targetCard.getAttribute('data-index'), 10);

  currentSettings.focusedWordIndex = targetWordIdx;

  if (currentSettings.isSelectionModeActive) {
    if (currentSettings.selectedWordIndices.includes(targetWordIdx)) {
      currentSettings.selectedWordIndices = currentSettings.selectedWordIndices.filter(i => i !== targetWordIdx);
      targetCard.classList.remove('selected');
    } else {
      currentSettings.selectedWordIndices.push(targetWordIdx);
      targetCard.classList.add('selected');
    }
    updateManagementButtons();
  } else {
    currentSettings.selectedWordIndices = [targetWordIdx];
  }

  cards.forEach(c => c.classList.remove('focused', 'row-active'));
  targetRow.forEach(c => c.classList.add('row-active'));
  targetCard.classList.add('focused');
  targetCard.focus();
  targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  saveSettings();
  const activeWords = getActiveWords();
  if (activeWords[targetWordIdx]) {
    speakText(cleanJapaneseSpeakText(activeWords[targetWordIdx].japanese), 'ja');
  }
}

// Handle keyboard arrows and card select speak
function navigateFocus(direction) {
  const words = getActiveWords();
  if (words.length === 0) return;

  stopSpeech();

  let nextIdx = currentSettings.focusedWordIndex;
  if (direction === 'next') {
    nextIdx = (nextIdx + 1) % words.length;
  } else if (direction === 'prev') {
    nextIdx = (nextIdx - 1 + words.length) % words.length;
  }

  currentSettings.focusedWordIndex = nextIdx;
  currentSettings.selectedWordIndices = [nextIdx];
  saveSettings();
  renderCards();

  // Scroll to active card
  const card = document.querySelector(`.vocab-card[data-index="${nextIdx}"]`);
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card.focus();
  }

  speakText(cleanJapaneseSpeakText(words[nextIdx].japanese), 'ja');
}

// Move selected items to Hard list
function moveSelectedToHard() {
  if (isInOriginalOrder()) return;
  const selectedIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => a - b);
  if (selectedIdxs.length === 0 || currentSettings.isHard) return;

  const currentKey = getActiveLessonKey();
  const targetKey = currentSettings.currentLesson + " - Hard";
  const db = getActiveDb();

  const itemsToMove = selectedIdxs.map(idx => (db[currentKey] || [])[idx]).filter(Boolean);
  
  // Custom categories: copy instead of move
  const shouldCopy = currentSettings.customCategories.includes(currentSettings.currentLesson);

  if (!shouldCopy) {
    db[currentKey] = (db[currentKey] || []).filter((_, idx) => !selectedIdxs.includes(idx));
  }
  
  if (!db[targetKey]) db[targetKey] = [];
  const uniqueItemsToMove = itemsToMove.filter(w => {
    return !db[targetKey].some(destWord => 
      destWord.japanese.trim() === w.japanese.trim() && 
      destWord.english.trim() === w.english.trim()
    );
  });
  db[targetKey].push(...uniqueItemsToMove);

  currentSettings.selectedWordIndices = [];
  currentSettings.focusedWordIndex = -1;
  saveWords();
  saveSettings();
  renderCards();
  showToast(`${shouldCopy ? 'Copied' : 'Moved'} ${selectedIdxs.length} word(s) to Hard list.`, 'success');
}

// Move selected items to Normal list
function moveSelectedToNormal() {
  if (isInOriginalOrder()) return;
  const selectedIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => a - b);
  if (selectedIdxs.length === 0 || !currentSettings.isHard) return;

  const currentKey = getActiveLessonKey();
  const targetKey = currentSettings.currentLesson;
  const db = getActiveDb();

  const itemsToMove = selectedIdxs.map(idx => (db[currentKey] || [])[idx]).filter(Boolean);
  
  const shouldCopy = currentSettings.customCategories.includes(currentSettings.currentLesson);

  if (!shouldCopy) {
    db[currentKey] = (db[currentKey] || []).filter((_, idx) => !selectedIdxs.includes(idx));
  }
  
  if (!db[targetKey]) db[targetKey] = [];
  const uniqueItemsToMove = itemsToMove.filter(w => {
    return !db[targetKey].some(destWord => 
      destWord.japanese.trim() === w.japanese.trim() && 
      destWord.english.trim() === w.english.trim()
    );
  });
  db[targetKey].push(...uniqueItemsToMove);

  currentSettings.selectedWordIndices = [];
  currentSettings.focusedWordIndex = -1;
  saveWords();
  saveSettings();
  renderCards();
  showToast(`${shouldCopy ? 'Copied' : 'Moved'} ${selectedIdxs.length} word(s) to Normal list.`, 'success');
}

// Move selected items UP in position (left)
function moveSelectedUp() {
  const inOrig = isInOriginalOrder();
  const currentKey = inOrig ? currentSettings.currentLesson : getActiveLessonKey();
  const db = inOrig ? currentOriginalWordsDb : getActiveDb();
  const list = db[currentKey];
  if (!list || list.length === 0) return;

  const selectedIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => a - b);
  if (selectedIdxs.length === 0) return;

  const isAllAtTop = selectedIdxs.every((idx, i) => idx === i);
  if (isAllAtTop) return; // Already at top, do nothing

  const selectedElements = selectedIdxs.map(idx => list[idx]);
  const unselectedElements = list.filter((_, idx) => !selectedIdxs.includes(idx));

  const insertIdx = Math.max(0, selectedIdxs[0] - 1);
  unselectedElements.splice(insertIdx, 0, ...selectedElements);
  db[currentKey] = unselectedElements;

  // Calculate new contiguous indices for selection
  const newSelectedIdxs = [];
  for (let i = 0; i < selectedElements.length; i++) {
    newSelectedIdxs.push(insertIdx + i);
  }

  // Update selection and focus
  currentSettings.selectedWordIndices = newSelectedIdxs;
  const focusInSelected = selectedIdxs.indexOf(currentSettings.focusedWordIndex);
  if (focusInSelected !== -1) {
    currentSettings.focusedWordIndex = insertIdx + focusInSelected;
  } else {
    currentSettings.focusedWordIndex = newSelectedIdxs[0];
  }
  saveWords();
  saveSettings();
  renderCards();
}

// Move selected items DOWN in position (right)
function moveSelectedDown() {
  const inOrig = isInOriginalOrder();
  const currentKey = inOrig ? currentSettings.currentLesson : getActiveLessonKey();
  const db = inOrig ? currentOriginalWordsDb : getActiveDb();
  const list = db[currentKey];
  if (!list || list.length === 0) return;

  const selectedIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => a - b);
  if (selectedIdxs.length === 0) return;

  const k = selectedIdxs.length;
  const isAllAtBottom = selectedIdxs.every((idx, i) => idx === (list.length - k + i));
  if (isAllAtBottom) return; // Already at bottom, do nothing

  const lastSelected = selectedIdxs[selectedIdxs.length - 1];
  const selectedElements = selectedIdxs.map(idx => list[idx]);
  const unselectedElements = list.filter((_, idx) => !selectedIdxs.includes(idx));

  const insertIdx = Math.max(0, Math.min(unselectedElements.length, (lastSelected + 2) - selectedIdxs.length));
  unselectedElements.splice(insertIdx, 0, ...selectedElements);
  db[currentKey] = unselectedElements;

  // Calculate new contiguous indices for selection
  const newSelectedIdxs = [];
  for (let i = 0; i < selectedElements.length; i++) {
    newSelectedIdxs.push(insertIdx + i);
  }

  // Update selection and focus
  currentSettings.selectedWordIndices = newSelectedIdxs;
  const focusInSelected = selectedIdxs.indexOf(currentSettings.focusedWordIndex);
  if (focusInSelected !== -1) {
    currentSettings.focusedWordIndex = insertIdx + focusInSelected;
  } else {
    currentSettings.focusedWordIndex = newSelectedIdxs[0];
  }

  saveWords();
  saveSettings();
  renderCards();
}

// Delete selected items
function deleteSelected() {
  const inOrig = isInOriginalOrder();
  const currentKey = inOrig ? currentSettings.currentLesson : getActiveLessonKey();
  const db = inOrig ? currentOriginalWordsDb : getActiveDb();
  const list = db[currentKey];
  if (!list) return;

  const selectedIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => b - a);
  if (selectedIdxs.length === 0) return;

  if (confirm(`Are you sure you want to delete ${selectedIdxs.length} selected word(s)?`)) {
    selectedIdxs.forEach(idx => {
      list.splice(idx, 1);
    });

    currentSettings.selectedWordIndices = [];
    currentSettings.focusedWordIndex = -1;
    saveWords();
    saveSettings();
    renderCards();
    showToast(`Deleted ${selectedIdxs.length} word(s).`, 'success');
  }
}

// ==========================================================================
// IMPORT SYSTEM
// ==========================================================================

function isMultiCategoryImportText(text) {
  if (!text) return false;
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length === 0) return false;
  const firstLine = lines[0];
  return /^(Extra|Lesson|Genki|Genji)\s+(\d+)$/i.test(firstLine);
}

function normalizeCategoryHeader(headerLine) {
  const m = headerLine.trim().match(/^(Extra|Lesson|Genki|Genji)\s+(\d+)$/i);
  if (!m) return null;
  let prefix = m[1];
  const num = parseInt(m[2], 10);
  
  if (/^extra$/i.test(prefix)) prefix = "Extra";
  else if (/^lesson$/i.test(prefix)) prefix = "Lesson";
  else if (/^(genki|genji)$/i.test(prefix)) prefix = "Genki";
  
  return `${prefix} ${String(num).padStart(2, '0')}`;
}

function parseMultiCategoryImport(text) {
  const lines = text.split('\n');
  const sections = [];
  let currentHeader = null;
  let currentLines = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const normalizedHeader = normalizeCategoryHeader(trimmed);

    if (normalizedHeader) {
      if (currentHeader) {
        sections.push({
          category: currentHeader,
          text: currentLines.join('\n')
        });
      }
      currentHeader = normalizedHeader;
      currentLines = [];
    } else {
      if (currentHeader) {
        currentLines.push(rawLine);
      }
    }
  }

  if (currentHeader) {
    sections.push({
      category: currentHeader,
      text: currentLines.join('\n')
    });
  }

  const results = [];
  sections.forEach(sec => {
    const words = parseWords(sec.text);
    if (words.length > 0) {
      results.push({
        category: sec.category,
        words: words
      });
    }
  });

  return results;
}

function triggerImport() {
  const textarea = document.getElementById('import-text');
  if (!textarea) return;

  const text = textarea.value.trim();
  if (!text) {
    showToast("Please enter vocabulary text.", "danger");
    return;
  }

  // Check if first non-empty line matches multi-category format {Extra/Lesson/Genki} {number}
  const inOrig = isInOriginalOrder();
  if (isMultiCategoryImportText(text)) {
    const sections = parseMultiCategoryImport(text);
    let totalWords = 0;
    const updatedCategories = [];

    sections.forEach(sec => {
      const catKey = sec.category;
      if (inOrig) {
        if (!currentOriginalWordsDb[catKey]) currentOriginalWordsDb[catKey] = [];
        currentOriginalWordsDb[catKey] = currentOriginalWordsDb[catKey].concat(sec.words);
      } else {
        const db = getActiveDb();
        if (!db[catKey]) db[catKey] = [];
        if (!db[catKey + " - Hard"]) db[catKey + " - Hard"] = [];
        db[catKey] = db[catKey].concat(sec.words);
      }
      totalWords += sec.words.length;
      if (!updatedCategories.includes(catKey)) {
        updatedCategories.push(catKey);
      }
    });

    if (totalWords === 0) {
      showToast("No valid vocabulary entries detected. Match 3 or 4-line format.", "danger");
      return;
    }

    saveWords();
    renderCards();
    closeActiveModal();
    textarea.value = "";
    
    if (updatedCategories.length === 1) {
      showToast(`Successfully imported ${totalWords} word(s) into ${cleanCategoryNameForUI(updatedCategories[0])} (${inOrig ? 'Original Order' : 'Custom Order'}).`, 'success');
    } else {
      showToast(`Successfully imported ${totalWords} word(s) across ${updatedCategories.length} categories (${inOrig ? 'Original Order' : 'Custom Order'}).`, 'success');
    }
    return;
  }

  // Original single-category import
  const parsed = parseWords(text);
  if (parsed.length === 0) {
    showToast("No valid vocabulary entries detected. Match 3 or 4-line format.", "danger");
    return;
  }

  if (inOrig) {
    const baseKey = currentSettings.currentLesson;
    if (!currentOriginalWordsDb[baseKey]) currentOriginalWordsDb[baseKey] = [];
    currentOriginalWordsDb[baseKey] = currentOriginalWordsDb[baseKey].concat(parsed);
  } else {
    const currentKey = getActiveLessonKey();
    const db = getActiveDb();
    if (!db[currentKey]) db[currentKey] = [];
    db[currentKey] = db[currentKey].concat(parsed);
  }

  saveWords();
  renderCards();
  closeActiveModal();
  textarea.value = "";
  showToast(`Successfully imported ${parsed.length} word(s) to ${inOrig ? 'Original Order' : 'Custom Order'}.`, 'success');
}

// ==========================================================================
// QUIZ CONTROLLER & ENGINE
// ==========================================================================

let quizStates = [];
let quizSourceSelectedWords = null;

function startQuiz(customWordsList = null) {
  let words = [];

  const orderRadio = document.querySelector('input[name="quiz-order"]:checked');
  const orderVal = orderRadio ? orderRadio.value : (currentSettings.quizOrder || 'original');
  currentSettings.quizOrder = orderVal;

  if (customWordsList && Array.isArray(customWordsList) && customWordsList.length > 0) {
    words = customWordsList.map(w => ({ ...w }));
  } else if (currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
    const activeWords = getActiveWords();
    const sortedSelIdxs = [...currentSettings.selectedWordIndices].sort((a, b) => a - b);
    let selWords = [];
    if (sortedSelIdxs.length === 1 && orderVal === 'original') {
      selWords = activeWords.slice(sortedSelIdxs[0]);
    } else {
      selWords = sortedSelIdxs.map(i => activeWords[i]).filter(Boolean);
    }
    if (selWords.length > 0) {
      words = selWords.map(w => ({
        japanese: w.japanese,
        english: w.english,
        romaji: w.romaji,
        kanji: w.kanji || "",
        tags: w.tags || []
      }));
      quizSourceSelectedWords = [...words];
    }
  }

  if (words.length === 0) {
    quizSourceSelectedWords = null;
    const container = document.getElementById('quiz-lessons-container');
    const checkedBoxes = container ? container.querySelectorAll('input[type="checkbox"]:checked') : [];
    
    if (checkedBoxes.length > 0) {
      const isHardActive = currentSettings.isHard;
      const db = getActiveDb();
      checkedBoxes.forEach(cb => {
        const val = cb.value;
        const key = isHardActive ? `${val} - Hard` : val;
        const list = db[key] || [];
        list.forEach(w => {
          if (isWordVisible(w)) {
            words.push({
              japanese: w.japanese,
              english: w.english,
              romaji: w.romaji,
              kanji: w.kanji || "",
              tags: w.tags || []
            });
          }
        });
      });
    } else {
      words = getActiveWords().map(w => ({
        japanese: w.japanese,
        english: w.english,
        romaji: w.romaji,
        kanji: w.kanji || "",
        tags: w.tags || []
      }));
    }
  }

  if (words.length === 0) {
    showToast("Cannot start quiz: selected lesson(s) have no words.", "danger");
    return;
  }

  const modeSelect = document.getElementById('quiz-mode-select');
  currentSettings.quizMode = modeSelect.value;
  saveSettings();

  // Prepare quiz deck
  quizWords = orderVal === 'random' ? shuffleArray(words) : [...words];
  quizCurrentIndex = 0;
  quizScore = 0;
  
  // Initialize states for each question
  quizStates = quizWords.map(() => ({
    answered: false,
    userTyped: "",
    isCorrect: false
  }));

  // Toggle Quiz Views and Reset Navigation Controls
  document.getElementById('quiz-setup-view').classList.add('hidden');
  document.getElementById('quiz-active-view').classList.remove('hidden');

  document.getElementById('btn-quiz-prev').classList.remove('hidden');
  document.getElementById('btn-quiz-next').classList.remove('hidden');
  document.getElementById('btn-quiz-flag').classList.remove('hidden');
  document.getElementById('quiz-completion-controls').classList.add('hidden');

  // Update R and O button visibility in Quiz Header
  const btnQuickRand = document.getElementById('btn-quiz-quick-random');
  const btnQuickOrig = document.getElementById('btn-quiz-quick-original');
  if (btnQuickRand && btnQuickOrig) {
    if (orderVal === 'original') {
      btnQuickRand.classList.remove('hidden');
      btnQuickOrig.classList.add('hidden');
    } else {
      btnQuickRand.classList.add('hidden');
      btnQuickOrig.classList.remove('hidden');
    }
  }

  showQuizQuestion();
}

function restartQuizWithOrder(newOrder) {
  currentSettings.quizOrder = newOrder;
  const radio = document.querySelector(`input[name="quiz-order"][value="${newOrder}"]`);
  if (radio) radio.checked = true;
  saveSettings();
  if (quizSourceSelectedWords && quizSourceSelectedWords.length > 0) {
    startQuiz(quizSourceSelectedWords);
  } else {
    startQuiz();
  }
}

function updateQuizNavigationButtons() {
  const prevBtn = document.getElementById('btn-quiz-prev');
  const nextBtn = document.getElementById('btn-quiz-next');
  if (!prevBtn || !nextBtn) return;

  prevBtn.disabled = (quizCurrentIndex === 0);

  if (quizCurrentIndex === quizWords.length - 1) {
    nextBtn.innerHTML = `
      Finish
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
    `;
    nextBtn.classList.remove('btn-accent');
    nextBtn.classList.add('btn-success');
  } else {
    nextBtn.innerHTML = `
      Next
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
    `;
    nextBtn.classList.add('btn-accent');
    nextBtn.classList.remove('btn-success');
  }
}

function cleanRomajiForMatch(str) {
  if (!str) return "";
  return str.toLowerCase().replace(/[\s\-~()\[\]\/]/g, '');
}

function checkRomajiMatch(typed, correct) {
  if (!typed || !correct) return false;
  const cleanTyped = cleanRomajiForMatch(typed);
  const alts = correct.split('(or)').map(a => cleanRomajiForMatch(a));
  if (alts.includes(cleanTyped)) return true;
  for (const alt of correct.split('(or)')) {
    if (alt.includes('/')) {
      const expanded1 = alt.replace(/\b([a-zA-Z]+)\/([a-zA-Z]+)\b/, '$1');
      const expanded2 = alt.replace(/\b([a-zA-Z]+)\/([a-zA-Z]+)\b/, '$2');
      if (cleanRomajiForMatch(expanded1) === cleanTyped || cleanRomajiForMatch(expanded2) === cleanTyped) {
        return true;
      }
    }
  }
  return false;
}

function showQuizQuestion() {
  if (quizCurrentIndex >= quizWords.length) {
    finishQuiz();
    return;
  }

  const word = quizWords[quizCurrentIndex];
  const mode = currentSettings.quizMode;
  const state = quizStates[quizCurrentIndex];

  // Reset inputs & feedback DOM
  document.getElementById('quiz-typed-answer').value = state.userTyped || "";
  
  const qBox = document.querySelector('.quiz-question-box');
  const feedbackBox = document.getElementById('quiz-feedback-box');
  const inputContainer = document.getElementById('quiz-input-container');
  const btnReveal = document.getElementById('btn-quiz-reveal');
  const scoreText = document.getElementById('quiz-score-text');

  qBox.classList.add('hidden');
  feedbackBox.classList.add('hidden');
  feedbackBox.className = "quiz-feedback-box hidden";
  inputContainer.classList.add('hidden');
  btnReveal.classList.add('hidden');

  console.log('word peak:',word);

  var dataTem = getCopiedCategoriesList(word);
  console.log('data bro',dataTem);
  if(dataTem.length>0){
      qBox.classList.add('green-border-left');
  }
  else{
    qBox.classList.remove('green-border-left');
  }

  // Set Score displays
  const isWritingQuiz = ['quiz3', 'quiz4', 'quiz5', 'quiz7'].includes(mode);
  if (isWritingQuiz) {
    scoreText.classList.remove('hidden');
    scoreText.textContent = `Score: ${quizScore} / ${quizWords.length}`;
  } else {
    scoreText.classList.add('hidden');
  }

  // Update Progress DOM
  document.getElementById('quiz-progress-text').textContent = `Question ${quizCurrentIndex + 1} of ${quizWords.length}`;
  const pct = (quizCurrentIndex / quizWords.length) * 100;
  document.getElementById('quiz-progress-bar').style.width = `${pct}%`;

  // Display and trigger sound synthesis depending on Quiz mode
  const qTextEl = document.getElementById('quiz-question-text');
  qTextEl.className = "quiz-question-text";

  // Setup based on answered state
  if (state.answered) {
    // Answer Side (Only Answer is visible, Question box is hidden)
    document.getElementById('quiz-reveal-japanese').textContent = word.japanese;
    document.getElementById('quiz-reveal-english').textContent = word.english;
    document.getElementById('quiz-reveal-romaji').textContent = word.romaji;
    const elKanji = document.getElementById('quiz-reveal-kanji');
    if (elKanji) {
      elKanji.textContent = word.kanji || "--";
    }

    const feedbackTitle = document.getElementById('quiz-feedback-title');
    feedbackBox.classList.remove('hidden');
    feedbackBox.classList.add('flashcard-back-active');

    if (isWritingQuiz) {
      if (state.isCorrect) {
        feedbackBox.className = "quiz-feedback-box correct flashcard-back-active";
        feedbackTitle.textContent = "Correct!";
      } else {
        feedbackBox.className = "quiz-feedback-box incorrect flashcard-back-active";
        feedbackTitle.textContent = `Incorrect! You typed: "${state.userTyped}"`;
      }
    } else {
      feedbackBox.className = "quiz-feedback-box flashcard-back-active";
      feedbackTitle.textContent = "Answer:";
    }

    const revealRomajiSection = feedbackBox.querySelector('.reveal-romaji-section');
    if (revealRomajiSection) revealRomajiSection.style.display = "flex";
  } else {
    // Question Side (Only Question is visible, Feedback box is hidden)
    qBox.classList.remove('hidden');
    
    if (mode === 'quiz1' || mode === 'quiz3' || mode === 'quiz7') {
      // English -> Japanese/Romaji
      qTextEl.textContent = word.english;
      speakText(word.english, 'en');
    } else if (mode === 'quiz6') {
      // Romaji -> English
      qTextEl.textContent = word.romaji;
      speakText(cleanJapaneseSpeakText(word.japanese), 'ja');
    } else if (mode === 'quiz9') {
      // Kanji -> Japanese (don't read out question)
      qTextEl.textContent = word.kanji || word.japanese;
      qTextEl.classList.add('text-japanese');
    } else {
      // Japanese -> English/Romaji (Review / Writing)
      qTextEl.textContent = word.japanese;
      qTextEl.classList.add('text-japanese');
      if (mode !== 'quiz8') {
        speakText(cleanJapaneseSpeakText(word.japanese), 'ja');
      }
    }

    if (isWritingQuiz) {
      inputContainer.classList.remove('hidden');
      const input = document.getElementById('quiz-typed-answer');
      input.focus();
    } else {
      btnReveal.classList.remove('hidden');
      btnReveal.focus();
    }
  }

  const answerArea = document.querySelector('.quiz-answer-area');
  if (answerArea) {
    answerArea.style.marginBottom = state.answered ? "0px" : "";
  }

  updateQuizNavigationButtons();

  // Update Quiz Info Button Visibility based on Points data
  const btnQuizInfo = document.getElementById('btn-quiz-info');
  if (btnQuizInfo) {
    const pointsData = getPointsForWord(word);
    if (pointsData && pointsData.length > 0) {
      btnQuizInfo.classList.remove('hidden');
      btnQuizInfo.title = pointsData.length > 1 ? `View Word Notes & Comparisons (${pointsData.length}) (I)` : 'View Word Notes & Comparison (I)';
    } else {
      btnQuizInfo.classList.add('hidden');
    }
  }

  const belongs = belongsToAnyCustomCategory(word);
  if (belongs) {
    qBox.classList.add('atleast-one-category');
    feedbackBox.classList.add('atleast-one-category');
  } else {
    qBox.classList.remove('atleast-one-category');
    feedbackBox.classList.remove('atleast-one-category');
  }
}

// Speak the current quiz word Japanese audio manually
function speakCurrentQuizWord() {
  if (quizCurrentIndex >= quizWords.length) return;
  const word = quizWords[quizCurrentIndex];
  stopSpeech();
  speakText(cleanJapaneseSpeakText(word.japanese), 'ja');
}

function speakQuizAnswer() {
  if (quizCurrentIndex >= quizWords.length) return;
  const word = quizWords[quizCurrentIndex];
  const mode = currentSettings.quizMode;
  
  stopSpeech();
  
  if (mode === 'quiz1' || mode === 'quiz3' || mode === 'quiz5' || mode === 'quiz7' || mode === 'quiz8' || mode === 'quiz9') {
    speakText(cleanJapaneseSpeakText(word.japanese), 'ja');
  } else {
    speakText(word.english, 'en');
  }
}

// Reveal Answer and Validate User Entry
function checkQuizAnswer() {
  const state = quizStates[quizCurrentIndex];
  if (state.answered) return;

  const word = quizWords[quizCurrentIndex];
  const mode = currentSettings.quizMode;
  const isWritingQuiz = ['quiz3', 'quiz4', 'quiz5', 'quiz7'].includes(mode);

  let isCorrect = false;
  let userTyped = "";

  if (isWritingQuiz) {
    userTyped = document.getElementById('quiz-typed-answer').value;
    state.userTyped = userTyped;
    
    if (mode === 'quiz3') {
      isCorrect = checkJapaneseMatch(userTyped, word.japanese);
    } else if (mode === 'quiz4') {
      isCorrect = checkEnglishMatch(userTyped, word.english);
    } else if (mode === 'quiz5' || mode === 'quiz7') {
      isCorrect = checkRomajiMatch(userTyped, word.romaji);
    }

    state.isCorrect = isCorrect;
    if (isCorrect) {
      quizScore++;
    }
  }

  state.answered = true;
  showQuizQuestion();

  // If flashcard modes, speak the revealed word
  if (!isWritingQuiz) {
    if (mode === 'quiz1' || mode === 'quiz8' || mode === 'quiz9') {
      speakText(cleanJapaneseSpeakText(word.japanese), 'ja');
    } else if (mode === 'quiz2' || mode === 'quiz6') {
      speakText(word.english, 'en');
    }
  }
}

function nextQuizQuestion() {
  if (quizCurrentIndex < quizWords.length - 1) {
    quizCurrentIndex++;
    const state = quizStates[quizCurrentIndex];
    const mode = currentSettings.quizMode;
    const isWritingQuiz = ['quiz3', 'quiz4', 'quiz5', 'quiz7'].includes(mode);
    
    if (state.answered) {
      if (isWritingQuiz && state.isCorrect) {
        quizScore = Math.max(0, quizScore - 1);
      }
      state.answered = false;
    }
    
    showQuizQuestion();
  } else {
    finishQuiz();
  }
}

function prevQuizQuestion() {
  if (quizCurrentIndex > 0) {
    quizCurrentIndex--;
    const state = quizStates[quizCurrentIndex];
    const mode = currentSettings.quizMode;
    const isWritingQuiz = ['quiz3', 'quiz4', 'quiz5', 'quiz7'].includes(mode);
    
    if (state.answered) {
      if (isWritingQuiz && state.isCorrect) {
        quizScore = Math.max(0, quizScore - 1);
      }
      state.answered = false;
    }
    
    showQuizQuestion();
  }
}

function finishQuiz() {
  document.getElementById('quiz-progress-bar').style.width = '100%';
  const mode = currentSettings.quizMode;
  const isWritingQuiz = ['quiz3', 'quiz4', 'quiz5', 'quiz7'].includes(mode);

  const qTextEl = document.getElementById('quiz-question-text');
  qTextEl.className = "quiz-question-text";
  
  if (isWritingQuiz) {
    const pct = quizWords.length > 0 ? Math.round((quizScore / quizWords.length) * 100) : 0;
    qTextEl.textContent = `Quiz Complete! Score: ${quizScore}/${quizWords.length} (${pct}%)`;
  } else {
    qTextEl.textContent = "Quiz Complete!";
  }

  // Ensure the main question box is visible for completion text
  document.querySelector('.quiz-question-box').classList.remove('hidden');

  document.getElementById('quiz-feedback-box').className = "quiz-feedback-box hidden";
  document.getElementById('btn-quiz-reveal').classList.add('hidden');
  document.getElementById('quiz-input-container').classList.add('hidden');
  
  // Hide standard quiz navigation
  document.getElementById('btn-quiz-prev').classList.add('hidden');
  document.getElementById('btn-quiz-next').classList.add('hidden');
  document.getElementById('btn-quiz-flag').classList.add('hidden');
  const btnQuizInfo = document.getElementById('btn-quiz-info');
  if (btnQuizInfo) btnQuizInfo.classList.add('hidden');

  // Show Completion Controls
  const completionControls = document.getElementById('quiz-completion-controls');
  if (completionControls) {
    completionControls.classList.remove('hidden');
    
    // Update the Toggle Difficulty button label based on current mode
    const toggleDiffBtn = document.getElementById('btn-quiz-toggle-difficulty');
    if (toggleDiffBtn) {
      toggleDiffBtn.textContent = currentSettings.isHard ? "Start Normal Quiz" : "Start Hard Quiz";
    }
  }

  showToast("Quiz completed successfully!", "success");
}

function restartCurrentQuiz() {
  if (quizSourceSelectedWords && quizSourceSelectedWords.length > 0) {
    startQuiz(quizSourceSelectedWords);
  } else {
    startQuiz();
  }
}

function toggleDifficultyAndQuiz() {
  currentSettings.isHard = !currentSettings.isHard;
  
  const normalRadio = document.getElementById('mode-normal');
  const hardRadio = document.getElementById('mode-hard');
  if (currentSettings.isHard) {
    if (hardRadio) hardRadio.checked = true;
  } else {
    if (normalRadio) normalRadio.checked = true;
  }
  
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveSettings();
  renderCards();
  
  startQuiz();
  showToast(`Switched category to: ${currentSettings.isHard ? 'Hard' : 'Normal'} and restarted quiz!`, 'info');
}

function startNextLessonQuiz(isNextHardMode = false) {
  const filteredCats = getOrderedCategoriesForActiveGroup();
  if (!filteredCats || filteredCats.length === 0) return;
  
  let idx = filteredCats.indexOf(currentSettings.currentLesson);
  if (idx === -1) {
    currentSettings.currentLesson = filteredCats[0];
  } else {
    idx = (idx + 1) % filteredCats.length;
    currentSettings.currentLesson = filteredCats[idx];
  }
  
  currentSettings.isHard = isNextHardMode;
  if (currentSettings.multiCategoryConfig) {
    currentSettings.multiCategoryConfig.active = false;
  }
  
  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) selectLesson.value = currentSettings.currentLesson;
  
  const normalRadio = document.getElementById('mode-normal');
  const hardRadio = document.getElementById('mode-hard');
  if (isNextHardMode) {
    if (hardRadio) hardRadio.checked = true;
  } else {
    if (normalRadio) normalRadio.checked = true;
  }
  
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  if (!currentSettings.lastGroupCategories) currentSettings.lastGroupCategories = {};
  currentSettings.lastGroupCategories[currentSettings.activeDbGroup] = currentSettings.currentLesson;
  recordCategoryNavigation(currentSettings.currentLesson, currentSettings.activeDbGroup, currentSettings.isHard);

  saveSettings();
  renderCards();
  
  // Re-populate the quiz checklist with the new next lesson active check
  populateQuizSetupLessons();

  startQuiz();
  showToast(`Moved to ${cleanCategoryNameForUI(currentSettings.currentLesson)} (${isNextHardMode ? 'Hard' : 'Normal'}) and started quiz!`, 'info');
}

function flagCurrentQuizWord() {
  if (quizCurrentIndex >= quizWords.length) return;
  const word = quizWords[quizCurrentIndex];
  incrementWordFlag(word);
}

// Increment flag count on word
function incrementWordFlag(word) {
  const wKey = getWordKey(word);
  if (!currentSettings.flagCounts[wKey]) {
    currentSettings.flagCounts[wKey] = 0;
  }
  currentSettings.flagCounts[wKey]++;
  saveSettings();
  renderCards();
  showToast(`Flagged word: "${word.japanese}" (${currentSettings.flagCounts[wKey]} times)`, 'info');
}

// ==========================================================================
// SYSTEM EXPORTS & CLIPBOARD SYNC
// ==========================================================================

// Reset storage cache and reload settings
function resetCache() {
  if (confirm("Warning: This will clear all local overrides and flag records. Reset local storage cache?")) {
    localStorage.removeItem('n5_words');
    DB_CONFIGS.forEach(cfg => {
      localStorage.removeItem(cfg.storageKey);
      if (cfg.origStorageKey) localStorage.removeItem(cfg.origStorageKey);
    });
    localStorage.removeItem('n5_app_settings');
    localStorage.removeItem('n5_show_kanji_info');
    localStorage.removeItem('n5_special_mode');
    localStorage.removeItem('category_custom_orders');
    window.location.reload();
  }
}

// Export ONLY the active database vocabulary data package (Custom + Original Order for N5..N1, Custom only for Others)
function copySettingsToClipboard() {
  stopSpeech();

  const activeDbId = getActiveDatabaseId();
  const cfg = DB_CONFIGS.find(c => c.id === activeDbId) || DB_CONFIGS[0];

  let clipContent = `const ${cfg.varName} = {};\n\n`;
  for (const key in currentWordsDb) {
    if (key === 'Search Results' || key === 'Search Results - Hard' ||
        key === 'Show All Words' || key === 'Same Meaning' ||
        key === 'Same Romaji' || key === 'Similar Words') {
      continue;
    }
    if (getDatabaseForCategory(key) !== cfg.id) continue;
    clipContent += `${cfg.varName}["${key}"] = \`${serializeWords(currentWordsDb[key])}\`;\n\n`;
  }

  if (cfg.origVarName) {
    clipContent += `const ${cfg.origVarName} = {};\n\n`;
    const emittedOrig = new Set();
    for (const key in currentOriginalWordsDb) {
      if (key === 'Search Results' || key === 'Search Results - Hard' ||
          key === 'Show All Words' || key === 'Same Meaning' ||
          key === 'Same Romaji' || key === 'Similar Words' || key.endsWith(' - Hard')) {
        continue;
      }
      if (getDatabaseForCategory(key) !== cfg.id) continue;
      emittedOrig.add(key);
      clipContent += `${cfg.origVarName}["${key}"] = \`${serializeWords(currentOriginalWordsDb[key])}\`;\n\n`;
    }
    for (const key in currentWordsDb) {
      if (key.endsWith(' - Hard') || key === 'Search Results' ||
          key === 'Show All Words' || key === 'Same Meaning' ||
          key === 'Same Romaji' || key === 'Similar Words') {
        continue;
      }
      if (getDatabaseForCategory(key) !== cfg.id || emittedOrig.has(key)) continue;
      emittedOrig.add(key);
      clipContent += `${cfg.origVarName}["${key}"] = \`${serializeWords(currentOriginalWordsDb[key] || [])}\`;\n\n`;
    }
  }

  // Write copy
  navigator.clipboard.writeText(clipContent)
    .then(() => {
      showToast(`${cfg.id} configuration (${cfg.fileName}) copied to clipboard!`, "success");
    })
    .catch(err => {
      console.error("Failed to copy clipboard data:", err);
      showToast(`Error writing ${cfg.id} configuration copy to clipboard.`, "danger");
    });
}

// Export ONLY main application settings (settings.js)
function copyMainConfigToClipboard() {
  stopSpeech();

  const clipContent = "const appSettings = " + JSON.stringify(currentSettings, null, 2) + ";\n";

  navigator.clipboard.writeText(clipContent)
    .then(() => {
      showToast("Main configuration (settings.js) copied to clipboard!", "success");
    })
    .catch(err => {
      console.error("Failed to copy main configuration:", err);
      showToast("Error writing main configuration copy to clipboard.", "danger");
    });
}

function copyCurrentCategoryToClipboardNewFormat() {
  stopSpeech();
  
  const cat = currentSettings.currentLesson;
  const words = getActiveWords();

  let text = "";
  words.forEach(w => {
    text += `${w.japanese}\n${w.english}\n${w.romaji}\n\n`;
  });

  text = text.trim();

  if (!text) {
    showToast("No words in this category to copy.", "warning");
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => {
      showToast(`Copied words of "${cat}" to clipboard!`, "success");
    })
    .catch(err => {
      console.error("Failed to copy words:", err);
      showToast("Error writing to clipboard.", "danger");
    });
}

function copySelectedWordsRomajiEnglishToClipboard() {
  stopSpeech();

  const activeWords = getActiveWords();
  let selectedIdxs = [...(currentSettings.selectedWordIndices || [])].sort((a, b) => a - b);
  if (selectedIdxs.length === 0 && currentSettings.focusedWordIndex >= 0 && currentSettings.focusedWordIndex < activeWords.length) {
    selectedIdxs = [currentSettings.focusedWordIndex];
  }
  const selectedWords = selectedIdxs
    .filter(idx => idx >= 0 && idx < activeWords.length)
    .map(idx => activeWords[idx]);

  if (selectedWords.length === 0) {
    showToast("No words selected to copy.", "warning");
    return;
  }

  const text = selectedWords
    .map(w => `${(w.romaji || '').trim()}\n${(w.english || '').trim()}`)
    .join('\n\n');

  if (!text.trim()) {
    showToast("Selected words have no content to copy.", "warning");
    return;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => {
        showToast(`Copied ${selectedWords.length} word(s) to clipboard!`, "success");
      })
      .catch(err => {
        console.error("Failed to copy words:", err);
        fallbackCopyToClipboard(text, selectedWords.length);
      });
  } else {
    fallbackCopyToClipboard(text, selectedWords.length);
  }
}

function fallbackCopyToClipboard(text, count) {
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    if (successful) {
      showToast(`Copied ${count} word(s) to clipboard!`, "success");
    } else {
      showToast("Error writing to clipboard.", "danger");
    }
  } catch (err) {
    console.error("Fallback copy failed:", err);
    showToast("Error writing to clipboard.", "danger");
  }
}

function updateGroupDropdownOptionsVisibility() {
  const selectLevel = document.getElementById('select-db-level');
  const selectGroup = document.getElementById('select-db-group');
  if (!selectLevel || !selectGroup) return;

  const level = selectLevel.value;
  const isOthersDb = (level === "Others");
  const groupContainer = selectGroup.closest ? selectGroup.closest('.quiz-option-group') : null;

  if (groupContainer) {
    groupContainer.style.display = isOthersDb ? "none" : "block";
  }

  const standardOptIds = [
    'opt-db-group-lessons',
    'opt-db-group-extra', 'opt-db-group-genki'
  ];

  standardOptIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  });

  if (!isOthersDb) {
    const genkiOpt = document.getElementById('opt-db-group-genki');
    if (genkiOpt) {
      if (level === "N5" || level === "N4") {
        genkiOpt.style.display = "block";
      } else {
        genkiOpt.style.display = "none";
        if (selectGroup.value === "Genki") {
          selectGroup.value = "Lessons";
        }
      }
    }
  }
}

function syncSettingsDropdownsFromActiveGroup() {
  const selectLevel = document.getElementById('select-db-level');
  const selectGroup = document.getElementById('select-db-group');
  if (!selectLevel || !selectGroup) return;

  const active = currentSettings.activeDbGroup || "N5 Lessons";
  const levelGroup = selectLevel.closest ? selectLevel.closest('.quiz-option-group') : null;
  if (levelGroup) levelGroup.style.display = "block";

  if (active === "Others" || active.endsWith("Others")) {
    selectLevel.value = "Others";
    updateGroupDropdownOptionsVisibility();
  } else {
    const parts = active.split(" ");
    const level = parts[0];
    const group = parts.slice(1).join(" ");
    selectLevel.value = level;
    updateGroupDropdownOptionsVisibility();
    selectGroup.value = group;
  }
}

function syncActiveGroupFromSettingsDropdowns(changedSource) {
  const selectLevel = document.getElementById('select-db-level');
  const selectGroup = document.getElementById('select-db-group');
  if (!selectLevel || !selectGroup) return;

  updateGroupDropdownOptionsVisibility();

  const level = selectLevel.value;
  const group = selectGroup.value;

  if (level === "Others") {
    currentSettings.activeDbGroup = "Others";
  } else {
    currentSettings.activeDbGroup = `${level} ${group}`;
  }
}

// ==========================================================================
// MODAL STATE OVERLAY TOGGLES
// ==========================================================================

function openModal(modalId) {
  stopSpeech();
  document.getElementById('modal-backdrop').classList.remove('hidden');
  document.getElementById(modalId).classList.remove('hidden');
  syncFullscreenKeyboardLock();
  
  if (modalId === 'modal-flagged') {
    renderFlaggedWordsList();
  } else if (modalId === 'modal-settings') {
    syncSettingsDropdownsFromActiveGroup();
    const chkShowKanjiInfo = document.getElementById('chk-show-kanji-info');
    if (chkShowKanjiInfo) {
      chkShowKanjiInfo.checked = Boolean(currentSettings.showKanjiInfo);
    }
    const chkSpecialMode = document.getElementById('chk-special-mode');
    if (chkSpecialMode) {
      chkSpecialMode.checked = Boolean(currentSettings.specialMode);
    }
    const selectLevel = document.getElementById('select-db-level');
    const selectGroup = document.getElementById('select-db-group');
    const isOthersDb = (currentSettings.activeDbGroup === "Others" || (currentSettings.activeDbGroup || "").endsWith("Others"));
    const focusTarget = isOthersDb ? selectLevel : (selectGroup || selectLevel);
    if (focusTarget) {
      setTimeout(() => {
        focusTarget.focus();
      }, 100);
    }
  }
}

function closeActiveModal() {
  const pointsModal = document.getElementById('modal-points-info');
  const quizModal = document.getElementById('modal-quiz');
  
  // If points info modal is open on top of active quiz modal, close only points modal
  if (pointsModal && !pointsModal.classList.contains('hidden') && quizModal && !quizModal.classList.contains('hidden')) {
    pointsModal.classList.add('hidden');
    stopSpeech();
    syncFullscreenKeyboardLock();
    return;
  }

  if (document.activeElement && typeof document.activeElement.closest === 'function' && document.activeElement.closest('.modal')) {
    if (typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  document.getElementById('modal-backdrop').classList.add('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));

  // Reset quiz panel view back to setup mode if quiz was closed
  document.getElementById('quiz-setup-view').classList.remove('hidden');
  document.getElementById('quiz-active-view').classList.add('hidden');
  stopSpeech();
  scheduleFullscreenKeyboardUnlock();
}

// Populate Flagged words modal interface
function renderFlaggedWordsList() {
  const container = document.getElementById('flagged-list-container');
  if (!container) return;

  container.innerHTML = "";

  // 1. Gather all words from active DB having flags > 0
  const flaggedItems = [];
  const db = getActiveDb();
  
  // Look through all lessons
  for (const lessonKey in db) {
    const list = db[lessonKey] || [];
    list.forEach(w => {
      const wKey = getWordKey(w);
      const flags = currentSettings.flagCounts[wKey] || 0;
      if (flags > 0) {
        // Prevent duplication if the same word matches multiple instances, but check details
        const exists = flaggedItems.find(f => f.japanese === w.japanese && f.english === w.english);
        if (!exists) {
          flaggedItems.push({
            word: w,
            count: flags,
            lesson: lessonKey
          });
        }
      }
    });
  }

  // 2. Sort flagged count descending
  flaggedItems.sort((a, b) => b.count - a.count);

  if (flaggedItems.length === 0) {
    container.innerHTML = '<p class="modal-instruction">No flagged vocabulary found.</p>';
    return;
  }

  flaggedItems.forEach(item => {
    const row = document.createElement('div');
    row.className = 'flagged-row';

    const left = document.createElement('div');
    left.className = 'flagged-row-left';
    left.innerHTML = `
      <div class="japanese">${item.word.japanese}</div>
      <div class="english">${item.word.english}</div>
      <div class="romaji">${item.word.romaji} (from ${cleanCategoryNameForUI(item.lesson)})</div>
    `;

    const right = document.createElement('div');
    right.className = 'flagged-row-right';
    
    const countPill = document.createElement('span');
    countPill.className = 'flag-count-pill';
    countPill.textContent = `${item.count} flag(s)`;

    const btnUnflag = document.createElement('button');
    btnUnflag.className = 'btn btn-secondary btn-small';
    btnUnflag.textContent = 'Clear';
    btnUnflag.addEventListener('click', () => {
      const wKey = getWordKey(item.word);
      delete currentSettings.flagCounts[wKey];
      saveSettings();
      renderCards();
      renderFlaggedWordsList();
      showToast(`Flags cleared for "${item.word.japanese}".`, 'info');
    });

    right.appendChild(countPill);
    right.appendChild(btnUnflag);

    row.appendChild(left);
    row.appendChild(right);
    container.appendChild(row);
  });
}
// ==========================================================================
// KEYBOARD SHORTCUT HELPER FUNCTIONS
// ==========================================================================

function navigateLessonCategory(direction) {
  const selectLesson = document.getElementById('select-lesson');
  if (!selectLesson || selectLesson.options.length === 0) return;
  
  let index = selectLesson.selectedIndex;
  if (index < 0 || isNaN(index)) index = 0;
  if (direction === 'next') {
    index = (index + 1) % selectLesson.options.length;
  } else if (direction === 'prev') {
    index = (index - 1 + selectLesson.options.length) % selectLesson.options.length;
  }
  
  if (!selectLesson.options[index]) return;
  const targetCategory = selectLesson.options[index].value;
  stopSpeech();
  
  if (targetCategory !== 'Multi-Category View' && currentSettings.multiCategoryConfig) {
    currentSettings.multiCategoryConfig.active = false;
  }
  currentSettings.currentLesson = targetCategory;
  syncOrderModeForCategoryNavigation(targetCategory, null);
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  selectLesson.value = targetCategory;
  
  saveSettings();
  renderCards();
  showToast(`Category: ${cleanCategoryNameForUI(targetCategory)}`, 'info');
}

function updateQuickLgeButtons() {
  const container = document.getElementById('quick-lge-group');
  const btnL = document.getElementById('btn-quick-lesson');
  const btnE = document.getElementById('btn-quick-extra');
  
  if (!container || !btnL || !btnE) return;

  const currentLesson = currentSettings.currentLesson || "";
  const m = currentLesson.match(/^(Lesson|Extra|Genki)\s+(\d+)/i);
  
  if (!m) {
    container.style.display = "none";
    return;
  }
  
  container.style.display = "flex";
  const type = m[1].toLowerCase();
  
  if (type === 'lesson') {
    btnL.style.display = 'none';
    btnE.style.display = 'inline-flex';
  } else if (type === 'extra') {
    btnL.style.display = 'inline-flex';
    btnE.style.display = 'none';
  } else {
    btnL.style.display = 'inline-flex';
    btnE.style.display = 'inline-flex';
  }
}

function hasLessonForCategory(categoryName) {
  let cat = categoryName || currentSettings.currentLesson || "";
  if (cat.endsWith(" - Hard")) {
    cat = cat.replace(" - Hard", "");
  }
  const m = cat.match(/^(Lesson|Extra|Genki)\s+(\d+)/i);
  if (!m) return false;
  
  const prefix = m[1].toLowerCase();
  if (prefix === 'lesson') return false; // Already in a Lesson category

  const num = parseInt(m[2], 10);
  const formattedNum = String(num).padStart(2, '0');
  const targetCategory = `Lesson ${formattedNum}`;
  
  if (targetCategory.toLowerCase() === cat.toLowerCase()) return false;

  // Check if targetCategory exists
  if (typeof currentWordsDb !== 'undefined' && currentWordsDb && (targetCategory in currentWordsDb)) {
    return true;
  }
  if (typeof allWords !== 'undefined' && allWords && (targetCategory in allWords)) {
    return true;
  }
  if (num >= 1 && num <= 125) {
    return true;
  }

  return false;
}

function switchCategoryType(targetType) {
  const currentLesson = currentSettings.currentLesson || "";
  const m = currentLesson.match(/^(Lesson|Extra|Genki)\s+(\d+)/i);
  if (!m) {
    if (targetType === 'L') {
      copySelectedWordsRomajiEnglishToClipboard();
      return;
    }
    showToast(`Current category does not have a number to switch to ${targetType}.`, 'warning');
    return;
  }
  
  const num = parseInt(m[2], 10);
  const formattedNum = String(num).padStart(2, '0');
  
  let targetCategory = "";
  if (targetType === 'L') {
    targetCategory = `Lesson ${formattedNum}`;
  } else if (targetType === 'E') {
    targetCategory = `Extra ${formattedNum}`;
  }
  
  if (!targetCategory || targetCategory === currentLesson) {
    if (targetType === 'L') {
      copySelectedWordsRomajiEnglishToClipboard();
      return;
    }
    return;
  }
  
  jumpToCategory(targetCategory);
}

function navigateActiveGroup(direction) {
  const groups = [
    "N5 Lessons",
    "N5 Extra",
    "N5 Genki",
    "N4 Lessons",
    "N4 Extra",
    "N4 Genki",
    "N3 Lessons",
    "N3 Extra",
    "N2 Lessons",
    "N2 Extra",
    "N1 Lessons",
    "N1 Extra",
    "Others"
  ];
  
  const currentGroup = currentSettings.activeDbGroup || "N5 Lessons";
  let idx = groups.indexOf(currentGroup);
  if (idx === -1) idx = 0;
  
  if (direction === 'next') {
    idx = (idx + 1) % groups.length;
  } else if (direction === 'prev') {
    idx = (idx - 1 + groups.length) % groups.length;
  }
  
  const targetGroup = groups[idx];
  currentSettings.activeDbGroup = targetGroup;
  
  if (currentSettings.multiCategoryConfig) {
    currentSettings.multiCategoryConfig.active = false;
  }
  const availableLessons = getLessonsForActiveGroup();
  if (currentSettings.lastGroupCategories && currentSettings.lastGroupCategories[targetGroup] && availableLessons.includes(currentSettings.lastGroupCategories[targetGroup])) {
    currentSettings.currentLesson = currentSettings.lastGroupCategories[targetGroup];
  } else {
    currentSettings.currentLesson = availableLessons[0] || "Show All Words";
    if (!currentSettings.lastGroupCategories) currentSettings.lastGroupCategories = {};
    currentSettings.lastGroupCategories[targetGroup] = currentSettings.currentLesson;
  }
  syncOrderModeForCategoryNavigation(currentSettings.currentLesson, null);
  
  syncSettingsDropdownsFromActiveGroup();
  
  saveSettings();
  populateLessonsDropdown();
  renderCards();
  populateQuizSetupLessons();
  
  showToast(`Database Group: ${targetGroup}`, 'info');
}

function selectFirstNonLessonNonKanjiCategory() {
  const selectLesson = document.getElementById('select-lesson');
  if (!selectLesson) return;
  for (let i = 0; i < selectLesson.options.length; i++) {
    const val = selectLesson.options[i].value;
    const isLesson = val.match(/^Lesson\s+\d+/i);
    const isKanji = val.match(/^Kanji\s+\d+/i) || val.match(/Kanji/i);
    if (!isLesson && !isKanji) {
      stopSpeech();
      if (currentSettings.multiCategoryConfig) {
        currentSettings.multiCategoryConfig.active = false;
      }
      currentSettings.currentLesson = val;
      currentSettings.focusedWordIndex = -1;
      currentSettings.selectedWordIndices = [];
      selectLesson.value = val;
      saveSettings();
      renderCards();
      showToast(`Category: ${val}`, 'info');
      break;
    }
  }
}

function gotoQuestionsCategory() {
  const selectLesson = document.getElementById('select-lesson');
  if (!selectLesson) return;
  const group = currentSettings.activeDbGroup || "N5 Lessons";
  let targetSuffix = "1";
  if (group.startsWith("N4")) {
    targetSuffix = "2";
  } else if (group.startsWith("N3")) {
    targetSuffix = "3";
  }
  const targetCategory = `Questions${targetSuffix}`;
  
  let found = false;
  for (let i = 0; i < selectLesson.options.length; i++) {
    if (selectLesson.options[i].value === targetCategory) {
      found = true;
      break;
    }
  }
  
  if (found) {
    stopSpeech();
    if (targetCategory !== 'Multi-Category View' && currentSettings.multiCategoryConfig) {
      currentSettings.multiCategoryConfig.active = false;
    }
    currentSettings.currentLesson = targetCategory;
    currentSettings.focusedWordIndex = -1;
    currentSettings.selectedWordIndices = [];
    selectLesson.value = targetCategory;
    saveSettings();
    renderCards();
    showToast(`Category: ${targetCategory}`, 'info');
  } else {
    showToast(`Category "${targetCategory}" not found in active group.`, 'warning');
  }
}

function selectAllWordsInSelectionMode() {
  const activeWords = getActiveWords();
  currentSettings.selectedWordIndices = activeWords.map((_, idx) => idx);
  saveSettings();
  renderCards();
  showToast(`Selected all ${activeWords.length} words`, 'info');
}

function populateQuizSetupLessons() {
  const container = document.getElementById('quiz-lessons-container');
  if (!container) return;
  
  container.innerHTML = "";

  if (currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
    const noticeDiv = document.createElement('div');
    noticeDiv.style.gridColumn = "1 / -1";
    noticeDiv.style.padding = "0.5rem 0.75rem";
    noticeDiv.style.marginBottom = "0.4rem";
    noticeDiv.style.borderRadius = "var(--radius-sm)";
    noticeDiv.style.background = "var(--accent-glow)";
    noticeDiv.style.border = "1px solid var(--accent-color)";
    noticeDiv.style.display = "flex";
    noticeDiv.style.alignItems = "center";
    noticeDiv.style.justifyContent = "space-between";
    noticeDiv.style.fontSize = "0.85rem";
    noticeDiv.style.fontWeight = "600";
    noticeDiv.style.color = "var(--text-primary)";

    noticeDiv.innerHTML = `
      <span>Quiz will play for <strong>${currentSettings.selectedWordIndices.length}</strong> selected word(s)</span>
      <button type="button" id="btn-quiz-clear-selected" class="btn btn-secondary btn-small" style="font-size: 0.75rem; padding: 0.2rem 0.5rem;">Clear Selection</button>
    `;
    container.appendChild(noticeDiv);

    const clearBtn = noticeDiv.querySelector('#btn-quiz-clear-selected');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        currentSettings.selectedWordIndices = [];
        currentSettings.focusedWordIndex = -1;
        saveSettings();
        renderCards();
        populateQuizSetupLessons();
        showToast("Cleared selected words for quiz", "info");
      });
    }
  }
  
  const keys = getCategoriesForActiveGroup();
  
  keys.forEach(val => {
    if (val === "Show All Words" || val === "Similar Words") return;
    
    const div = document.createElement('div');
    div.style.display = "flex";
    div.style.gap = "0.25rem";
    div.style.alignItems = "center";
    
    const isChecked = currentSettings.currentLesson === val;
    const cleanId = val.replace(/[^a-zA-Z0-9]/g, '');
    
    div.innerHTML = `
      <input type="checkbox" id="quiz-cb-${cleanId}" value="${val}" ${isChecked ? 'checked' : ''}>
      <label for="quiz-cb-${cleanId}" style="cursor:pointer; font-size: 0.9rem; color: var(--text-primary);">${cleanCategoryNameForUI(val)}</label>
    `;
    container.appendChild(div);
  });
}

function openQuizModal() {
  populateQuizSetupLessons();
  const btnQuizInfo = document.getElementById('btn-quiz-info');
  if (btnQuizInfo) btnQuizInfo.classList.add('hidden');
  openModal('modal-quiz');
}

function navigateQuizMode(direction) {
  const modeSelect = document.getElementById('quiz-mode-select');
  if (!modeSelect) return;
  
  let idx = modeSelect.selectedIndex;
  if (direction === 'next') {
    idx = (idx + 1) % modeSelect.options.length;
  } else {
    idx = (idx - 1 + modeSelect.options.length) % modeSelect.options.length;
  }
  
  modeSelect.selectedIndex = idx;
  currentSettings.quizMode = modeSelect.value;
  saveSettings();
  
  showToast(`Selected Mode: ${modeSelect.options[idx].text}`, 'info');
}

function setQuizOrder(order) {
  const orderRadio = document.getElementById(order === 'random' ? 'order-random' : 'order-original');
  if (orderRadio) {
    orderRadio.checked = true;
    currentSettings.quizOrder = order;
    saveSettings();
    showToast(`Order set to: ${order.toUpperCase()}`, 'info');
  }
}

function toggleQuizHardMode() {
  if (isInOriginalOrder()) {
    showToast("Original Order has a single list (no Normal/Hard toggle).", "info");
    return;
  }
  currentSettings.isHard = !currentSettings.isHard;
  
  const normalRadio = document.getElementById('mode-normal');
  const hardRadio = document.getElementById('mode-hard');
  if (currentSettings.isHard) {
    if (hardRadio) hardRadio.checked = true;
  } else {
    if (normalRadio) normalRadio.checked = true;
  }
  
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveSettings();
  renderCards();
  
  showToast(`Toggled category to: ${currentSettings.isHard ? 'Hard' : 'Normal'}`, 'info');
}

function updateSelectionModeUI() {
  const badge = document.getElementById('selection-mode-badge');
  const toggleBtn = document.getElementById('btn-toggle-selection-mode');
  const isActive = currentSettings.isSelectionModeActive;

  if (badge) {
    if (isActive) {
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  if (toggleBtn) {
    if (isActive) {
      toggleBtn.textContent = "Disable Selection Mode";
      toggleBtn.classList.add('btn-active-selection');
    } else {
      toggleBtn.textContent = "Enable Selection Mode";
      toggleBtn.classList.remove('btn-active-selection');
    }
  }

  document.body.classList.toggle('selection-mode-active', isActive);
}

function isMobileDevice() {
  return window.innerWidth <= 768;
}

// --------------------------------------------------------------------------
// CUSTOM CATEGORIES, SIMILAR WORDS, & EDITING MANAGEMENT
// --------------------------------------------------------------------------

function populateLessonsDropdown() {
  const selectLesson = document.getElementById('select-lesson');
  if (!selectLesson) return;
  
  selectLesson.innerHTML = "";

  const group = currentSettings.activeDbGroup || "N5 Lessons";
  
  const lessonsList = [];
  const othersList = [];
  
  const addStandard = (list, prefix, start, end) => {
    for (let i = start; i <= end; i++) {
      list.push(`${prefix} ${String(i).padStart(2, '0')}`);
    }
  };

  const addCustom = (list, suffix) => {
    const allKeys = Object.keys(currentWordsDb).filter(k => !k.endsWith(" - Hard"));
    allKeys.forEach(k => {
      if (k.endsWith(suffix)) {
        if (!list.includes(k)) list.push(k);
      }
    });
    if (currentSettings.customCategories) {
      currentSettings.customCategories.forEach(cat => {
        if (cat.endsWith(suffix)) {
          if (!list.includes(cat)) list.push(cat);
        }
      });
    }
  };

  if (group === "N5 Lessons") addStandard(lessonsList, "Lesson", 1, 25);
  else if (group === "N4 Lessons") addStandard(lessonsList, "Lesson", 26, 50);
  else if (group === "N3 Lessons") addStandard(lessonsList, "Lesson", 51, 75);
  else if (group === "N2 Lessons") addStandard(lessonsList, "Lesson", 76, 100);
  else if (group === "N1 Lessons") addStandard(lessonsList, "Lesson", 101, 125);

  else if (group === "N5 Extra") {
    addStandard(lessonsList, "Extra", 1, 25);
    addCustom(othersList, " E5");
  } else if (group === "N4 Extra") {
    addStandard(lessonsList, "Extra", 26, 50);
    addCustom(othersList, " E4");
  } else if (group === "N3 Extra") {
    addStandard(lessonsList, "Extra", 51, 75);
    addCustom(othersList, " E3");
  } else if (group === "N2 Extra") {
    addStandard(lessonsList, "Extra", 76, 100);
    addCustom(othersList, " E2");
  } else if (group === "N1 Extra") {
    addStandard(lessonsList, "Extra", 101, 125);
    addCustom(othersList, " E1");
  }

  else if (group === "N5 Genki") addStandard(lessonsList, "Genki", 1, 12);
  else if (group === "N4 Genki") addStandard(lessonsList, "Genki", 13, 23);
  else if (group === "Others" || group.endsWith("Others")) {
    const isOtherCat = (k) => {
      const assignedGrp = getAssignedCustomGroup(k);
      if (assignedGrp && assignedGrp !== group) return false;
      return !k.endsWith(" - Hard") &&
             !k.endsWith(" E5") && !k.endsWith(" E4") && !k.endsWith(" E3") && !k.endsWith(" E2") && !k.endsWith(" E1") &&
             !k.match(/^Lesson\s+\d+/i) &&
             !k.match(/^Extra\s+\d+/i) &&
             !k.match(/^Genki\s+\d+/i) &&
             k !== "Show All Words" && k !== "Same Meaning" && k !== "Same Romaji" && k !== "Similar Words";
    };

    const allKeys = Object.keys(currentWordsDb);
    allKeys.forEach(k => {
      if (isOtherCat(k) && !othersList.includes(k)) {
        othersList.push(k);
      }
    });
    if (currentSettings.customCategories) {
      currentSettings.customCategories.forEach(cat => {
        if (isOtherCat(cat) && !othersList.includes(cat)) {
          othersList.push(cat);
        }
      });
    }
  }

  getGroupCustomCategories(group).forEach(cat => {
    if (!lessonsList.includes(cat) && !othersList.includes(cat)) {
      othersList.push(cat);
    }
  });

  // Sort lists
  lessonsList.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  othersList.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  let contentCategories = [...lessonsList, ...othersList];

  // Apply custom category order if saved for this group
  const groupOrderKey = getCategoryOrderGroupKey();
  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[groupOrderKey];
  if (customOrder && Array.isArray(customOrder) && customOrder.length > 0) {
    const orderMap = new Map();
    customOrder.forEach((cat, idx) => orderMap.set(cat, idx));
    contentCategories.sort((a, b) => {
      const idxA = orderMap.has(a) ? orderMap.get(a) : 999999;
      const idxB = orderMap.has(b) ? orderMap.get(b) : 999999;
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  const specialList = [];
  if (group === "Others" || group.endsWith("Others")) {
    specialList.push("Show All Words", "Same Meaning", "Same Romaji");
  }
  const finalCategories = [...contentCategories, ...specialList];

  // If Multi-Category View is active, add option in dropdown only if categories match current partition/group
  if (currentSettings.multiCategoryConfig && currentSettings.multiCategoryConfig.active) {
    const mcCats = currentSettings.multiCategoryConfig.categories || [];
    const activeLessons = getLessonsForActiveGroup();
    const hasValidCategories = Array.isArray(mcCats) && mcCats.some(c => activeLessons.includes(c));
    if (!hasValidCategories) {
      currentSettings.multiCategoryConfig.active = false;
      if (currentSettings.currentLesson === 'Multi-Category View') {
        currentSettings.currentLesson = finalCategories[0] || "Show All Words";
      }
    } else {
      const modeKey = (currentSettings.multiCategoryConfig.mode || 'both').toLowerCase();
      const mcMode = modeKey === 'normal' ? 'NRML' : (modeKey === 'hard' ? 'HARD' : 'BOTH');
      const optMc = document.createElement('option');
      optMc.value = 'Multi-Category View';
      optMc.textContent = `★ Multi-Category View (${mcCats.length} Cats - ${mcMode})`;
      selectLesson.appendChild(optMc);
    }
  }

  finalCategories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cleanCategoryNameForUI(cat);
    selectLesson.appendChild(opt);
  });

  if (currentSettings.currentLesson) {
    if (currentSettings.currentLesson === 'Multi-Category View' && currentSettings.multiCategoryConfig && currentSettings.multiCategoryConfig.active) {
      selectLesson.value = 'Multi-Category View';
    } else if (!finalCategories.includes(currentSettings.currentLesson)) {
      currentSettings.currentLesson = finalCategories[0] || "Show All Words";
      saveSettings();
      selectLesson.value = currentSettings.currentLesson;
    } else {
      selectLesson.value = currentSettings.currentLesson;
    }
  }

  populateHiddenCategoriesUI();
  populateTagFilterDropdown();
  updateQuickLgeButtons();
}

function createCustomCategory() {
  const group = currentSettings.activeDbGroup || "N5 Lessons";
  if (group.endsWith("Lessons")) {
    showToast("Cannot create custom categories in Lessons groups.", "danger");
    return;
  }

  const catName = prompt(`Enter new custom category name for ${group}:`);
  if (catName === null) return;
  
  let trimmed = catName.trim();
  if (!trimmed) {
    showToast("Category name cannot be empty.", "danger");
    return;
  }
  if (trimmed.length > 50) {
    trimmed = trimmed.slice(0, 50).trim();
    showToast("Category name truncated to 50 characters.", "info");
  }
  
  let suffix = "";
  if (group === "Others" || group.endsWith("Others")) suffix = "";
  else if (group === "N5 Extra") suffix = " E5";
  else if (group === "N4 Extra") suffix = " E4";
  else if (group === "N3 Extra") suffix = " E3";
  else if (group === "N2 Extra") suffix = " E2";
  else if (group === "N1 Extra") suffix = " E1";
  
  if (suffix && !trimmed.endsWith(suffix)) {
    if (trimmed.length + suffix.length > 50) {
      trimmed = trimmed.slice(0, 50 - suffix.length).trim();
    }
    trimmed += suffix;
  }
  
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji"];
  if (reserved.includes(trimmed)) {
    showToast("This name is reserved or invalid.", "danger");
    return;
  }
  
  const db = getActiveDb();
  if (db[trimmed] || (currentSettings.customCategories && currentSettings.customCategories.includes(trimmed))) {
    showToast("This category already exists.", "danger");
    return;
  }

  if (!currentSettings.customCategories) currentSettings.customCategories = [];
  currentSettings.customCategories.push(trimmed);
  db[trimmed] = [];
  db[trimmed + " - Hard"] = [];
  
  saveSettings();
  saveWords();
  
  populateLessonsDropdown();
  
  // Switch to new category
  currentSettings.currentLesson = trimmed;
  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) selectLesson.value = trimmed;
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveSettings();
  renderCards();
  
  showToast(`Created category "${trimmed}"`, 'success');
}

function renameCurrentCategory() {
  const currentCat = currentSettings.currentLesson;
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results"];
  if (reserved.includes(currentCat)) {
    showToast("Cannot rename this view.", "danger");
    return;
  }

  const newName = prompt(`Enter new name for category "${currentCat}" (max 50 chars):`, currentCat);
  if (newName === null) return;
  let trimmed = newName.trim();
  if (!trimmed || trimmed === currentCat) return;
  if (trimmed.length > 50) {
    trimmed = trimmed.slice(0, 50).trim();
    showToast("Category name truncated to 50 characters.", "info");
  }

  if (reserved.includes(trimmed)) {
    showToast("This category name is reserved.", "danger");
    return;
  }

  const db = getActiveDb();
  if (db[trimmed] || db[trimmed + " - Hard"]) {
    showToast("A category with this name already exists.", "danger");
    return;
  }

  // 1. Capture current category sequence before rename to guarantee exact slot retention
  const groupOrderKey = getCategoryOrderGroupKey();
  const selectLessonElem = document.getElementById('select-lesson');
  let currentGroupOrder = [];
  if (currentSettings.customCategoryOrders && Array.isArray(currentSettings.customCategoryOrders[groupOrderKey]) && currentSettings.customCategoryOrders[groupOrderKey].length > 0) {
    currentGroupOrder = [...currentSettings.customCategoryOrders[groupOrderKey]];
  } else if (selectLessonElem && selectLessonElem.options.length > 0) {
    currentGroupOrder = Array.from(selectLessonElem.options)
      .map(o => o.value)
      .filter(v => !reserved.includes(v));
  } else {
    currentGroupOrder = getCategoriesForActiveGroup().filter(c => !c.endsWith(" - Hard"));
  }

  // 2. Rebuild db object in-place preserving exact key order
  const keys = Object.keys(db);
  const oldNormalWords = db[currentCat] || [];
  const oldHardWords = db[currentCat + " - Hard"] || [];
  const rebuiltDb = {};

  for (const k of keys) {
    if (k === currentCat) {
      rebuiltDb[trimmed] = oldNormalWords;
    } else if (k === currentCat + " - Hard") {
      rebuiltDb[trimmed + " - Hard"] = oldHardWords;
    } else {
      rebuiltDb[k] = db[k];
    }
  }
  if (!rebuiltDb[trimmed]) rebuiltDb[trimmed] = oldNormalWords;
  if (!rebuiltDb[trimmed + " - Hard"] && oldHardWords.length > 0) {
    rebuiltDb[trimmed + " - Hard"] = oldHardWords;
  }

  for (const k of keys) {
    delete db[k];
  }
  Object.assign(db, rebuiltDb);

  if (Object.prototype.hasOwnProperty.call(currentOriginalWordsDb, currentCat)) {
    currentOriginalWordsDb[trimmed] = currentOriginalWordsDb[currentCat];
    delete currentOriginalWordsDb[currentCat];
  }

  // 3. Update customCategoryOrders across all groups in-place
  if (!currentSettings.customCategoryOrders) {
    currentSettings.customCategoryOrders = {};
  }
  const catPosInCurrentGroup = currentGroupOrder.indexOf(currentCat);
  if (catPosInCurrentGroup >= 0) {
    currentGroupOrder[catPosInCurrentGroup] = trimmed;
  } else {
    currentGroupOrder.push(trimmed);
  }
  currentSettings.customCategoryOrders[groupOrderKey] = currentGroupOrder;

  for (const grp in currentSettings.customCategoryOrders) {
    if (grp !== groupOrderKey && Array.isArray(currentSettings.customCategoryOrders[grp])) {
      const idx = currentSettings.customCategoryOrders[grp].indexOf(currentCat);
      if (idx >= 0) {
        currentSettings.customCategoryOrders[grp][idx] = trimmed;
      }
    }
  }
  try {
    localStorage.setItem('category_custom_orders', JSON.stringify(currentSettings.customCategoryOrders));
  } catch (e) {}

  // 4. Update reorder modal working list if present
  if (Array.isArray(reorderCategoriesWorkingList)) {
    const wIdx = reorderCategoriesWorkingList.indexOf(currentCat);
    if (wIdx >= 0) {
      reorderCategoriesWorkingList[wIdx] = trimmed;
    }
  }

  // 5. Update customCategories and groupCustomCategories in-place
  if (currentSettings.customCategories) {
    const idx = currentSettings.customCategories.indexOf(currentCat);
    if (idx >= 0) {
      currentSettings.customCategories[idx] = trimmed;
    }
  }
  renameCustomCategoryInGroups(currentCat, trimmed);

  // 6. Update lastGroupCategories
  if (!currentSettings.lastGroupCategories) currentSettings.lastGroupCategories = {};
  for (const g in currentSettings.lastGroupCategories) {
    if (currentSettings.lastGroupCategories[g] === currentCat) {
      currentSettings.lastGroupCategories[g] = trimmed;
    }
  }
  currentSettings.lastGroupCategories[currentSettings.activeDbGroup] = trimmed;

  // 8. Update Multi-Category config if active
  if (currentSettings.multiCategoryConfig && Array.isArray(currentSettings.multiCategoryConfig.categories)) {
    const mcIdx = currentSettings.multiCategoryConfig.categories.indexOf(currentCat);
    if (mcIdx >= 0) {
      currentSettings.multiCategoryConfig.categories[mcIdx] = trimmed;
    }
  }

  // 9. Update hiddenCategories if present
  if (currentSettings.hiddenCategories && Array.isArray(currentSettings.hiddenCategories)) {
    const hIdx = currentSettings.hiddenCategories.indexOf(currentCat);
    if (hIdx >= 0) {
      currentSettings.hiddenCategories[hIdx] = trimmed;
    }
  }

  // 10. Update category navigation history
  if (typeof categoryNavHistory !== 'undefined' && Array.isArray(categoryNavHistory)) {
    categoryNavHistory.forEach(entry => {
      if (entry && entry.lesson === currentCat) {
        entry.lesson = trimmed;
      }
    });
  }

  currentSettings.currentLesson = trimmed;

  saveWords();
  saveSettings();
  populateLessonsDropdown();
  renderCards();
  showToast(`Renamed category to "${trimmed}"`, "success");
}

function deleteCurrentCategory() {
  const currentCat = currentSettings.currentLesson;
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  if (reserved.includes(currentCat)) {
    showToast("Cannot delete this view.", "danger");
    return;
  }

  if (!confirm(`Are you sure you want to delete category "${currentCat}" and all its words?`)) {
    return;
  }

  // Determine current display order and previous category BEFORE modifying database/settings
  const currentOrder = getOrderedCategoriesForActiveGroup();
  const currentIndex = currentOrder.indexOf(currentCat);
  let nextCat = "Show All Words";
  if (currentIndex > 0) {
    // Navigate to previous category in current order
    nextCat = currentOrder[currentIndex - 1];
  } else if (currentIndex === 0 && currentOrder.length > 1) {
    // If the first category is deleted, navigate to the next category in current order
    nextCat = currentOrder[1];
  } else if (currentOrder.length > 0) {
    const remaining = currentOrder.filter(c => c !== currentCat);
    nextCat = remaining.length > 0 ? remaining[0] : "Show All Words";
  }

  const db = getActiveDb();
  delete db[currentCat];
  delete db[currentCat + " - Hard"];
  delete currentOriginalWordsDb[currentCat];

  if (currentSettings.customCategories) {
    currentSettings.customCategories = currentSettings.customCategories.filter(c => c !== currentCat);
  }
  removeCustomCategoryFromGroups(currentCat);

  if (currentSettings.customCategoryOrders) {
    for (const grp in currentSettings.customCategoryOrders) {
      if (Array.isArray(currentSettings.customCategoryOrders[grp])) {
        currentSettings.customCategoryOrders[grp] = currentSettings.customCategoryOrders[grp].filter(c => c !== currentCat);
      }
    }
    try {
      localStorage.setItem('category_custom_orders', JSON.stringify(currentSettings.customCategoryOrders));
    } catch (e) {}
  }

  if (currentSettings.multiCategoryConfig && Array.isArray(currentSettings.multiCategoryConfig.categories)) {
    currentSettings.multiCategoryConfig.categories = currentSettings.multiCategoryConfig.categories.filter(c => c !== currentCat);
  }

  if (typeof categoryNavHistory !== 'undefined' && Array.isArray(categoryNavHistory)) {
    categoryNavHistory = categoryNavHistory.filter(entry => entry && entry.lesson !== currentCat);
    categoryNavHistoryIndex = Math.min(categoryNavHistoryIndex, categoryNavHistory.length - 1);
  }

  currentSettings.currentLesson = nextCat;
  if (!currentSettings.lastGroupCategories) currentSettings.lastGroupCategories = {};
  currentSettings.lastGroupCategories[currentSettings.activeDbGroup] = nextCat;
  recordCategoryNavigation(nextCat, currentSettings.activeDbGroup, currentSettings.isHard);

  saveWords();
  saveSettings();
  populateLessonsDropdown();
  renderCards();
  showToast(`Deleted category "${currentCat}"`, "success");
}

function removeCurrentCategoryWordsFromOtherCategories() {
  const currentCat = currentSettings.currentLesson;
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  if (!currentCat || reserved.includes(currentCat)) {
    showToast("Please select a specific category first.", "warning");
    return;
  }

  const db = getActiveDb();
  const targetWordsSet = new Set();
  const targetWordList = [];

  const collectWords = (list) => {
    if (Array.isArray(list)) {
      list.forEach(w => {
        if (w && w.japanese && w.english) {
          const jp = w.japanese.trim();
          const eng = w.english.trim();
          const key = `${jp}:::${eng.toLowerCase()}`;
          if (!targetWordsSet.has(key)) {
            targetWordsSet.add(key);
            targetWordList.push({ japanese: jp, english: eng });
          }
        }
      });
    }
  };

  collectWords(db[currentCat]);
  collectWords(db[currentCat + " - Hard"]);

  if (targetWordList.length === 0) {
    showToast(`No words found in category "${cleanCategoryNameForUI(currentCat)}".`, "info");
    return;
  }

  const catDisplayName = cleanCategoryNameForUI(currentCat);
  if (!confirm(`Are you sure you want to remove all ${targetWordList.length} word(s) present in "${catDisplayName}" from all other categories?`)) {
    return;
  }

  let totalRemovedCount = 0;
  const affectedCategoriesSet = new Set();

  for (const key in db) {
    if (reserved.includes(key) || key.startsWith("Search Results")) {
      continue;
    }

    const isHardKey = key.endsWith(" - Hard");
    const baseKey = isHardKey ? key.replace(" - Hard", "") : key;

    // Do NOT remove from the current category (neither normal nor hard)
    if (baseKey === currentCat) {
      continue;
    }

    if (Array.isArray(db[key])) {
      const initialCount = db[key].length;
      db[key] = db[key].filter(w => {
        if (!w || !w.japanese || !w.english) return true;
        const wordKey = `${w.japanese.trim()}:::${w.english.trim().toLowerCase()}`;
        return !targetWordsSet.has(wordKey);
      });
      const removed = initialCount - db[key].length;
      if (removed > 0) {
        totalRemovedCount += removed;
        affectedCategoriesSet.add(baseKey);
      }
    }
  }

  if (totalRemovedCount > 0) {
    saveWords();
    clearAllStateCaches();
    renderCards();
    showToast(`Removed ${totalRemovedCount} word occurrence(s) across ${affectedCategoriesSet.size} other categories.`, "success");
  } else {
    showToast(`None of the words in "${catDisplayName}" were found in any other category.`, "info");
  }
}

function removeDuplicatesInCurrentCategory() {
  const currentCat = currentSettings.currentLesson;
  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Search Results", "Multi-Category View"];
  if (!currentCat || reserved.includes(currentCat) || currentCat.startsWith("Search Results")) {
    showToast("Please select a specific category first.", "warning");
    return;
  }

  const catDisplayName = cleanCategoryNameForUI(currentCat);
  const inOrig = isInOriginalOrder();
  const seen = new Set();

  const dedupList = (list) => {
    if (!Array.isArray(list)) return { kept: [], removed: 0 };
    const kept = [];
    let removed = 0;
    list.forEach(w => {
      if (!w) return;
      const key = getWordExact4LineKey(w);
      if (seen.has(key)) {
        removed++;
      } else {
        seen.add(key);
        kept.push(w);
      }
    });
    return { kept, removed };
  };

  if (inOrig) {
    const origList = currentOriginalWordsDb[currentCat] || [];
    const { kept, removed } = dedupList(origList);
    if (removed === 0) {
      showToast(`No 4-line duplicates found in "${catDisplayName}" (Original Order).`, "info");
      return;
    }
    if (!confirm(`Remove ${removed} duplicate word(s) from "${catDisplayName}" (Original Order)?`)) {
      return;
    }
    currentOriginalWordsDb[currentCat] = kept;
    currentSettings.focusedWordIndex = -1;
    currentSettings.selectedWordIndices = [];
    saveWords();
    saveSettings();
    clearAllStateCaches();
    renderCards();
    showToast(`Removed ${removed} duplicate word(s) from "${catDisplayName}" (Original Order).`, "success");
    return;
  }

  const db = getActiveDb();
  const normKey = currentCat;
  const hardKey = currentCat + " - Hard";
  const normRes = dedupList(db[normKey]);
  const hardRes = dedupList(db[hardKey]);
  const totalRemoved = normRes.removed + hardRes.removed;

  if (totalRemoved === 0) {
    showToast(`No 4-line duplicates found in "${catDisplayName}".`, "info");
    return;
  }
  if (!confirm(`Remove ${totalRemoved} duplicate word(s) from "${catDisplayName}"?`)) {
    return;
  }

  if (Array.isArray(db[normKey])) db[normKey] = normRes.kept;
  if (Array.isArray(db[hardKey])) db[hardKey] = hardRes.kept;
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveWords();
  saveSettings();
  clearAllStateCaches();
  renderCards();
  showToast(`Removed ${totalRemoved} duplicate word(s) from "${catDisplayName}".`, "success");
}

// --------------------------------------------------------------------------
// CATEGORY REORDERING CONTROLLER
// --------------------------------------------------------------------------

let reorderCategoriesWorkingList = [];
let reorderDragSourceIdx = -1;
let draggedCategoryName = null;
let reorderAutoScrollTimer = null;

function handleReorderAutoScroll(container, clientY) {
  if (!container) return;
  const rect = container.getBoundingClientRect();
  const topThreshold = rect.top + 45;
  const bottomThreshold = rect.bottom - 45;

  if (reorderAutoScrollTimer) {
    clearInterval(reorderAutoScrollTimer);
    reorderAutoScrollTimer = null;
  }

  if (clientY < topThreshold) {
    const intensity = Math.max(3, Math.min(18, Math.round((topThreshold - clientY) / 2)));
    reorderAutoScrollTimer = setInterval(() => {
      container.scrollTop -= intensity;
    }, 20);
  } else if (clientY > bottomThreshold) {
    const intensity = Math.max(3, Math.min(18, Math.round((clientY - bottomThreshold) / 2)));
    reorderAutoScrollTimer = setInterval(() => {
      container.scrollTop += intensity;
    }, 20);
  }
}

function stopReorderAutoScroll() {
  if (reorderAutoScrollTimer) {
    clearInterval(reorderAutoScrollTimer);
    reorderAutoScrollTimer = null;
  }
}

function reorderCategoryItem(sourceCat, targetCat, placeAfter = false) {
  if (!sourceCat || !targetCat || sourceCat === targetCat) return;
  const fromIdx = reorderCategoriesWorkingList.indexOf(sourceCat);
  if (fromIdx < 0) return;

  // Remove source
  reorderCategoriesWorkingList.splice(fromIdx, 1);

  // Find target's new index in remaining list
  const newTargetIdx = reorderCategoriesWorkingList.indexOf(targetCat);
  if (newTargetIdx < 0) {
    reorderCategoriesWorkingList.push(sourceCat);
  } else {
    const insertIdx = placeAfter ? newTargetIdx + 1 : newTargetIdx;
    reorderCategoriesWorkingList.splice(insertIdx, 0, sourceCat);
  }

  renderReorderCategoriesList();
}

function startTouchReorderDrag(startEvent, sourceCat, sourceItem, container) {
  draggedCategoryName = sourceCat;
  sourceItem.classList.add('dragging');
  document.body.classList.add('reorder-is-dragging');

  const onPointerMove = (e) => {
    e.preventDefault();
    handleReorderAutoScroll(container, e.clientY);

    const elemUnder = document.elementFromPoint(e.clientX, e.clientY);
    const targetItem = elemUnder ? elemUnder.closest('.reorder-cat-item') : null;

    container.querySelectorAll('.reorder-cat-item').forEach(el => {
      if (el !== targetItem) {
        el.classList.remove('drag-over-top', 'drag-over-bottom');
      }
    });

    if (targetItem && targetItem !== sourceItem) {
      const rect = targetItem.getBoundingClientRect();
      const isLowerHalf = (e.clientY - rect.top) > (rect.height / 2);
      if (isLowerHalf) {
        targetItem.classList.add('drag-over-bottom');
        targetItem.classList.remove('drag-over-top');
      } else {
        targetItem.classList.add('drag-over-top');
        targetItem.classList.remove('drag-over-bottom');
      }
    }
  };

  const onPointerUp = (e) => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);

    stopReorderAutoScroll();
    document.body.classList.remove('reorder-is-dragging');
    sourceItem.classList.remove('dragging');

    const elemUnder = document.elementFromPoint(e.clientX, e.clientY);
    const targetItem = elemUnder ? elemUnder.closest('.reorder-cat-item') : null;

    container.querySelectorAll('.reorder-cat-item').forEach(el => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });

    if (targetItem && targetItem !== sourceItem) {
      const targetCat = targetItem.getAttribute('data-cat');
      const rect = targetItem.getBoundingClientRect();
      const isLowerHalf = (e.clientY - rect.top) > (rect.height / 2);
      reorderCategoryItem(sourceCat, targetCat, isLowerHalf);
    }
    draggedCategoryName = null;
  };

  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}

function openReorderCategoriesModal() {
  const groupKey = getCategoryOrderGroupKey();
  const groupNameElem = document.getElementById('reorder-group-name');
  if (groupNameElem) groupNameElem.textContent = groupKey;

  const allCats = getCategoriesForActiveGroup().filter(c => !c.endsWith(" - Hard"));
  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[groupKey];
  if (customOrder && Array.isArray(customOrder) && customOrder.length > 0) {
    const orderMap = new Map();
    customOrder.forEach((c, i) => orderMap.set(c, i));
    allCats.sort((a, b) => {
      const idxA = orderMap.has(a) ? orderMap.get(a) : 999999;
      const idxB = orderMap.has(b) ? orderMap.get(b) : 999999;
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  } else {
    allCats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }

  reorderCategoriesWorkingList = [...allCats];
  const filterInput = document.getElementById('reorder-cat-filter');
  if (filterInput) filterInput.value = "";
  renderReorderCategoriesList();
  openModal('modal-reorder-categories');
}

function renderReorderCategoriesList() {
  const container = document.getElementById('reorder-categories-list');
  if (!container) return;
  container.innerHTML = "";

  // Attach container-level drop handling to prevent missed drops and handle auto-scroll
  if (!container._dragListenersAttached) {
    container._dragListenersAttached = true;

    container.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      handleReorderAutoScroll(container, e.clientY);

      const targetItem = e.target.closest('.reorder-cat-item');
      if (!targetItem) {
        container.querySelectorAll('.reorder-cat-item').forEach(el => {
          el.classList.remove('drag-over-top', 'drag-over-bottom');
        });
        return;
      }

      const rect = targetItem.getBoundingClientRect();
      const isLowerHalf = (e.clientY - rect.top) > (rect.height / 2);

      container.querySelectorAll('.reorder-cat-item').forEach(el => {
        if (el !== targetItem) {
          el.classList.remove('drag-over-top', 'drag-over-bottom');
        }
      });

      if (isLowerHalf) {
        targetItem.classList.add('drag-over-bottom');
        targetItem.classList.remove('drag-over-top');
      } else {
        targetItem.classList.add('drag-over-top');
        targetItem.classList.remove('drag-over-bottom');
      }
    });

    container.addEventListener('dragleave', (e) => {
      if (e.relatedTarget && !container.contains(e.relatedTarget)) {
        stopReorderAutoScroll();
        container.querySelectorAll('.reorder-cat-item').forEach(el => {
          el.classList.remove('drag-over-top', 'drag-over-bottom');
        });
      }
    });

    container.addEventListener('drop', (e) => {
      e.preventDefault();
      stopReorderAutoScroll();
      document.body.classList.remove('reorder-is-dragging');

      const targetItem = e.target.closest('.reorder-cat-item');
      const sourceCat = draggedCategoryName;

      container.querySelectorAll('.reorder-cat-item').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom', 'dragging');
      });

      if (!targetItem || !sourceCat) {
        draggedCategoryName = null;
        return;
      }

      const targetCat = targetItem.getAttribute('data-cat');
      const rect = targetItem.getBoundingClientRect();
      const isLowerHalf = (e.clientY - rect.top) > (rect.height / 2);

      draggedCategoryName = null;
      reorderCategoryItem(sourceCat, targetCat, isLowerHalf);
    });
  }

  const filterInput = document.getElementById('reorder-cat-filter');
  const query = filterInput ? filterInput.value.trim().toLowerCase() : "";

  reorderCategoriesWorkingList.forEach((cat, idx) => {
    const cleanName = cleanCategoryNameForUI(cat);
    const matches = query === "" || cleanName.toLowerCase().includes(query) || cat.toLowerCase().includes(query);
    if (!matches) return;

    const item = document.createElement('div');
    item.className = 'reorder-cat-item';
    item.setAttribute('draggable', 'true');
    item.setAttribute('data-idx', idx);
    item.setAttribute('data-cat', cat);

    // Drag Handle (Grip icon with 6 dots)
    const handle = document.createElement('span');
    handle.className = 'reorder-cat-drag-handle';
    handle.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
        <circle cx="8" cy="5" r="1.8"/>
        <circle cx="16" cy="5" r="1.8"/>
        <circle cx="8" cy="12" r="1.8"/>
        <circle cx="16" cy="12" r="1.8"/>
        <circle cx="8" cy="19" r="1.8"/>
        <circle cx="16" cy="19" r="1.8"/>
      </svg>
    `;
    handle.title = 'Click and drag to reorder';
    
    // Support Touch & Pointer dragging
    handle.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        e.preventDefault();
        startTouchReorderDrag(e, cat, item, container);
      }
    });

    item.appendChild(handle);

    // Number + Name
    const nameSpan = document.createElement('span');
    nameSpan.className = 'reorder-cat-name';
    nameSpan.textContent = `${idx + 1}. ${cleanName}`;
    item.appendChild(nameSpan);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'reorder-cat-actions';

    // Top
    const btnTop = document.createElement('button');
    btnTop.className = 'btn btn-secondary';
    btnTop.innerHTML = '&uArr;';
    btnTop.title = 'Move to Top';
    btnTop.addEventListener('click', (e) => {
      e.stopPropagation();
      moveReorderCategoryItem(idx, 0);
    });

    // Up
    const btnUp = document.createElement('button');
    btnUp.className = 'btn btn-secondary';
    btnUp.innerHTML = '&#9650;';
    btnUp.title = 'Move Up';
    btnUp.addEventListener('click', (e) => {
      e.stopPropagation();
      moveReorderCategoryItem(idx, Math.max(0, idx - 1));
    });

    // Down
    const btnDown = document.createElement('button');
    btnDown.className = 'btn btn-secondary';
    btnDown.innerHTML = '&#9660;';
    btnDown.title = 'Move Down';
    btnDown.addEventListener('click', (e) => {
      e.stopPropagation();
      moveReorderCategoryItem(idx, Math.min(reorderCategoriesWorkingList.length - 1, idx + 1));
    });

    // Bottom
    const btnBottom = document.createElement('button');
    btnBottom.className = 'btn btn-secondary';
    btnBottom.innerHTML = '&dArr;';
    btnBottom.title = 'Move to Bottom';
    btnBottom.addEventListener('click', (e) => {
      e.stopPropagation();
      moveReorderCategoryItem(idx, reorderCategoriesWorkingList.length - 1);
    });

    actions.appendChild(btnTop);
    actions.appendChild(btnUp);
    actions.appendChild(btnDown);
    actions.appendChild(btnBottom);
    item.appendChild(actions);

    // HTML5 Drag and drop event listeners
    item.addEventListener('dragstart', (e) => {
      reorderDragSourceIdx = idx;
      draggedCategoryName = cat;
      item.classList.add('dragging');
      document.body.classList.add('reorder-is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', cat);
      }
    });

    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      document.body.classList.remove('reorder-is-dragging');
      stopReorderAutoScroll();
      container.querySelectorAll('.reorder-cat-item').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom');
      });
      draggedCategoryName = null;
    });

    container.appendChild(item);
  });
}

function moveReorderCategoryItem(fromIdx, toIdx) {
  if (fromIdx === toIdx || fromIdx < 0 || fromIdx >= reorderCategoriesWorkingList.length || toIdx < 0 || toIdx >= reorderCategoriesWorkingList.length) return;
  const [item] = reorderCategoriesWorkingList.splice(fromIdx, 1);
  reorderCategoriesWorkingList.splice(toIdx, 0, item);
  renderReorderCategoriesList();
}

function sortReorderedCategoriesAZ() {
  reorderCategoriesWorkingList.sort((a, b) => {
    const cleanA = cleanCategoryNameForUI(a);
    const cleanB = cleanCategoryNameForUI(b);
    return cleanA.localeCompare(cleanB, undefined, { numeric: true, sensitivity: 'base' });
  });
  renderReorderCategoriesList();
}

function resetReorderedCategoriesDefault() {
  const allCats = getCategoriesForActiveGroup().filter(c => !c.endsWith(" - Hard"));
  allCats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  reorderCategoriesWorkingList = [...allCats];
  renderReorderCategoriesList();
  showToast("Reset to default order. Click 'Save & Apply' to confirm.", "info");
}

function saveReorderedCategories() {
  const groupKey = getCategoryOrderGroupKey();
  if (!currentSettings.customCategoryOrders) {
    currentSettings.customCategoryOrders = {};
  }
  currentSettings.customCategoryOrders[groupKey] = [...reorderCategoriesWorkingList];
  try {
    localStorage.setItem('category_custom_orders', JSON.stringify(currentSettings.customCategoryOrders));
  } catch (e) {}
  saveSettings();
  clearAllStateCaches();
  populateLessonsDropdown();
  renderCards();
  closeActiveModal();
  showToast(`Saved category order for ${groupKey}`, "success");
}

// --------------------------------------------------------------------------
// MULTI-CATEGORY VIEW CONTROLLER
// --------------------------------------------------------------------------

let multiCategoryWorkingSelected = [];
let lastMultiCatClickedIndex = -1;
let currentMultiCatRenderedList = [];

function openMultiCategoryModal() {
  const groupKey = getCategoryOrderGroupKey();
  const groupLabel = document.getElementById('multi-cat-group-name');
  if (groupLabel) groupLabel.textContent = groupKey;

  const cfg = currentSettings.multiCategoryConfig || {};
  const allCatsForGroup = getCategoriesForActiveGroup().filter(c => !c.endsWith(" - Hard"));
  multiCategoryWorkingSelected = (cfg && Array.isArray(cfg.categories)) ? cfg.categories.filter(c => allCatsForGroup.includes(c)) : [];
  lastMultiCatClickedIndex = -1;

  const mode = (cfg && cfg.mode) ? cfg.mode : 'both';
  const radio = document.querySelector(`input[name="multi-category-mode"][value="${mode}"]`);
  if (radio) radio.checked = true;

  const searchInput = document.getElementById('multi-cat-search');
  if (searchInput) searchInput.value = "";

  renderMultiCategoryChecklist();
  updateMultiCategorySelectedCount();
  openModal('modal-multi-category');
}

function renderMultiCategoryChecklist() {
  const container = document.getElementById('multi-cat-checklist');
  if (!container) return;
  container.innerHTML = "";

  const groupKey = getCategoryOrderGroupKey();
  const allCats = getCategoriesForActiveGroup().filter(c => !c.endsWith(" - Hard"));
  const customOrder = currentSettings.customCategoryOrders && currentSettings.customCategoryOrders[groupKey];
  if (customOrder && Array.isArray(customOrder) && customOrder.length > 0) {
    const orderMap = new Map();
    customOrder.forEach((c, i) => orderMap.set(c, i));
    allCats.sort((a, b) => {
      const idxA = orderMap.has(a) ? orderMap.get(a) : 999999;
      const idxB = orderMap.has(b) ? orderMap.get(b) : 999999;
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  } else {
    allCats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }

  const searchInput = document.getElementById('multi-cat-search');
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const db = getActiveDb();

  currentMultiCatRenderedList = [];

  allCats.forEach(cat => {
    const cleanName = cleanCategoryNameForUI(cat);
    const matches = query === "" || cleanName.toLowerCase().includes(query) || cat.toLowerCase().includes(query);
    if (!matches) return;

    const itemIndex = currentMultiCatRenderedList.length;
    currentMultiCatRenderedList.push(cat);

    const normalCount = db[cat] ? db[cat].length : 0;
    const hardKey = cat + " - Hard";
    const hardCount = db[hardKey] ? db[hardKey].length : 0;

    const item = document.createElement('div');
    item.className = 'multi-cat-item';
    item.setAttribute('data-cat', cat);
    item.setAttribute('data-index', String(itemIndex));
    item.title = cleanName;

    const isChecked = multiCategoryWorkingSelected.includes(cat);
    if (isChecked) item.classList.add('checked');
    if (itemIndex === lastMultiCatClickedIndex) item.classList.add('active-anchor');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = cat;
    cb.checked = isChecked;

    const nameSpan = document.createElement('span');
    nameSpan.className = 'multi-cat-name';
    nameSpan.textContent = cleanName;

    const countsSpan = document.createElement('span');
    countsSpan.className = 'multi-cat-counts';
    countsSpan.textContent = `${normalCount}N / ${hardCount}H`;

    item.appendChild(cb);
    item.appendChild(nameSpan);
    item.appendChild(countsSpan);

    item.addEventListener('click', (e) => {
      handleMultiCategoryItemClick(cat, itemIndex, e);
    });

    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      handleMultiCategoryItemClick(cat, itemIndex, e);
    });

    container.appendChild(item);
  });
}

function handleMultiCategoryItemClick(cat, itemIndex, event) {
  const isCheckboxTarget = event.target && event.target.tagName && event.target.tagName.toLowerCase() === 'input';

  if (isMobileDevice()) {
    // Mobile: tap toggles selection (like Ctrl+click)
    if (multiCategoryWorkingSelected.includes(cat)) {
      multiCategoryWorkingSelected = multiCategoryWorkingSelected.filter(c => c !== cat);
    } else {
      multiCategoryWorkingSelected.push(cat);
    }
    lastMultiCatClickedIndex = itemIndex;
  } else {
    // Desktop / Laptop / Tablet
    if (event.shiftKey) {
      // Shift + click: range selection (identical to word selection range logic)
      if (multiCategoryWorkingSelected.length === 0) {
        for (let i = 0; i <= itemIndex; i++) {
          const cName = currentMultiCatRenderedList[i];
          if (cName && !multiCategoryWorkingSelected.includes(cName)) {
            multiCategoryWorkingSelected.push(cName);
          }
        }
      } else {
        let closestIndex = -1;
        let minDiff = Infinity;
        currentMultiCatRenderedList.forEach((cName, i) => {
          if (multiCategoryWorkingSelected.includes(cName)) {
            const diff = Math.abs(itemIndex - i);
            if (diff < minDiff) {
              minDiff = diff;
              closestIndex = i;
            }
          }
        });
        if (closestIndex < 0) closestIndex = 0;

        const start = Math.min(closestIndex, itemIndex);
        const end = Math.max(closestIndex, itemIndex);
        for (let i = start; i <= end; i++) {
          const cName = currentMultiCatRenderedList[i];
          if (cName && !multiCategoryWorkingSelected.includes(cName)) {
            multiCategoryWorkingSelected.push(cName);
          }
        }
      }
      lastMultiCatClickedIndex = itemIndex;
    } else if (event.ctrlKey || event.metaKey) {
      // Ctrl + click: toggle selection
      if (multiCategoryWorkingSelected.includes(cat)) {
        multiCategoryWorkingSelected = multiCategoryWorkingSelected.filter(c => c !== cat);
      } else {
        multiCategoryWorkingSelected.push(cat);
      }
      lastMultiCatClickedIndex = itemIndex;
    } else if (isCheckboxTarget) {
      // Direct checkbox click: toggle selection
      if (multiCategoryWorkingSelected.includes(cat)) {
        multiCategoryWorkingSelected = multiCategoryWorkingSelected.filter(c => c !== cat);
      } else {
        multiCategoryWorkingSelected.push(cat);
      }
      lastMultiCatClickedIndex = itemIndex;
    } else {
      // Regular click: select ONLY this category
      multiCategoryWorkingSelected = [cat];
      lastMultiCatClickedIndex = itemIndex;
    }
  }

  updateMultiCategoryChecklistDOM();
  updateMultiCategorySelectedCount();
}

function updateMultiCategoryChecklistDOM() {
  const container = document.getElementById('multi-cat-checklist');
  if (!container) return;
  const items = container.querySelectorAll('.multi-cat-item');
  items.forEach((item, idx) => {
    const cat = item.getAttribute('data-cat');
    const cb = item.querySelector('input[type="checkbox"]');
    const isChecked = multiCategoryWorkingSelected.includes(cat);
    if (cb) cb.checked = isChecked;
    item.classList.toggle('checked', isChecked);
    item.classList.toggle('active-anchor', idx === lastMultiCatClickedIndex);
  });
}

function updateMultiCategorySelectedCount() {
  const countSpan = document.getElementById('multi-cat-selected-count');
  if (countSpan) {
    countSpan.textContent = `${multiCategoryWorkingSelected.length} selected`;
  }
}

function selectAllMultiCategories() {
  currentMultiCatRenderedList.forEach(cat => {
    if (!multiCategoryWorkingSelected.includes(cat)) {
      multiCategoryWorkingSelected.push(cat);
    }
  });
  updateMultiCategoryChecklistDOM();
  updateMultiCategorySelectedCount();
}

function clearAllMultiCategories() {
  multiCategoryWorkingSelected = [];
  lastMultiCatClickedIndex = -1;
  updateMultiCategoryChecklistDOM();
  updateMultiCategorySelectedCount();
}

function applyMultiCategorySelection() {
  if (multiCategoryWorkingSelected.length === 0) {
    showToast("Please select at least one category.", "danger");
    return;
  }

  const selectedModeRadio = document.querySelector('input[name="multi-category-mode"]:checked');
  const selectedMode = selectedModeRadio ? selectedModeRadio.value : 'both';

  currentSettings.multiCategoryConfig = {
    active: true,
    categories: [...multiCategoryWorkingSelected],
    mode: selectedMode
  };

  currentSettings.currentLesson = 'Multi-Category View';
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];

  saveSettings();
  populateLessonsDropdown();
  renderCards();
  closeActiveModal();
  const modeKey = selectedMode.toLowerCase();
  const modeLabel = modeKey === 'normal' ? 'NRML' : (modeKey === 'hard' ? 'HARD' : 'BOTH');
  showToast(`Showing ${multiCategoryWorkingSelected.length} categories (${modeLabel})`, "success");
}

// --------------------------------------------------------------------------
// --------------------------------------------------------------------------
// LEARNED KANJIS VOCABULARY GENERATOR & FILTER CONTROLLER
// --------------------------------------------------------------------------

const KANJI_CHAR_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF\u3005]/g;

// Reference canonical list of all kanjis in learning order
const ALL_KANJIS_STRING = "上下大工八入山口九一人力川七十三二女玉本子丸正土犬夕出目火五四手天王左中月々田右六小立丁日刀才千木水白文円矢明市牛切方戸太父少友毛半心字生台母午北今古外分引止用万広冬竹車央写仕耳早気平花足打穴百氷虫内男主名不号元他去皿先赤休申見貝石礼糸町宝村世年角斤青体色来社当図毎羽林行金草里光作多肉会交近夜兄豚雨米走同言自形皮空音学代考回谷声西何麦弟全後血両化国亡死地東食前有家私知活長曲首姉点安室科海羊店星州取茶思歩向妹辺付札鳥黒船必象末氏失魚床以組画欠未紙通民由理映校雪南強夏高教時弱週風記黄答反身君局買京雲楽数決住電森助馬間場医朝次番絵所池究道役研者支話投対受美予服比度発定表客重持像負相要新事部和県保返乗屋売送辛苦泳談仮験物具実試使勝界進酒始業算運漢鳴集配飲終顔落農速了頭聞院調鉄語葉習軽線最開頁親公読求転路病横解歌直起功成岸競争便老命指初味追神良意労級好昔低育令拾注利位仲放秒別特共努伝戦波洋誰働悪息章登寒深倍勉消祭野階庭港彼暑湯僕島童員商都動第期植根短球泉流合疲歯族旅待温着皆謝整橋缶選器暗疑料情感様養緑熱億俺想殺宿鏡然詩練賞問館士課標銀題輪能芸雰骨束周閉協例折基性妥卒固望材参完松約残願季格苺頑囲的念井希狼紀軍秋信岩仏猫変晴勇泣司区英丈夫舐福飯計法晩昼払毒昨帰式列浅単技坂匹春陽術寺浴箱係治危冒曜留弁証存面遠園門府幸急笑荷阪企政品守辞真関険典専冗書是結底因詳識劇干敗渉果官署察堂幻非愛薬覚常鼻無原喜恋悲塩席側兵説細梅警告達焼借弓脳飴胸繋喫等枚忘苛訓種報句許可僧禁静座煙汽叩喉類洗禅得加冊埋忙閥布歴続減易絡笛履容団史昆徒宙混善順宇詞芋改乱節連舌暴財若裕尻確械被犯害議難災嫌困夢震在飛産罪個機倒経率圧防刺臭余尾論厚妻責建条済叶委省制批断任素敵羨設検餌岡増査判件際祈挙貰認資義権派務税総援態誕衣状賀築降各評費姿勢諦示寝営坊罰策案提域更応宮袖吸過領脱統価値副観藤演呼崎施城護鬼割効職秀贅俳停宅痒裁律導革乳収痛現備紫則棚突準張優沢師幹看庁額腕腹境燃担祝届違差展審層視環製述武型狭供管載質量販肩規株触輸腰慣居逮票属捕候輩況涼響莫鮮満与掛隠模含訟限肥豊栄抜替給景巻捜構影絞訴補渡接再独獣菓討故較造創垂励激占障我徴授往鉛郵針従復河貯印振挫怪汗捻拭筆怒昇迷招濃睡康端極求郎健誘貸憧惑退途靴眠暇段症締迫訪織悩屈攻撃浜綺益沼児揃憲冷処微博程凍巨稚幼婦麗修奇妙衆潔清録逆移精隊庫券傘略積添宴板壊僚杯娘診督寄乾欧恐猛江韓雄玄航監勧宗請怖索臣催街詰緊閣促烈魅背騒飾預渇版柵旗浮越照灯漏系覧婚姪懐撮枕遊快貧延購押乏匂盗適翌符濡帯廊離径融均豪除貨孫墓幾尋編陸探鑑泥巣普妨棒粉既救似富散華嘆偵胃驚掃菜脈徳倉績酸賛祖銭衛机汚飼複染卵永眼液採志興込恩久党序雑桜密秘厳捨訳騙欲暖迎傷灰装著裏股異皇拡屁暮忠肺誌儲操筋甥否盛宣賃敬尊熟噂砂簡僅蒸蔵糖納諸窓豆枝揮刻爪承咳幕紅歓奴聖推臓損磁誤源純薦丼腐沿射縮隷粋痩吐貴縦勤拝熊噌彫捉杉喋鍋銅舎潰漠酔炎軒紹介湖講寿測厄互油己獄戚為唾恥遅汁醤滞剣破涙亀酢諾盟将舞債伎鹿換姓牙旧炒般津療継遺維奈核廃献沖漬依縄鮭踏伸甘貿頼超叔湧幅患狙陣塁弾葬抗崩遣掲爆眉恵闘漁香湾抱旬聴臨兆契刑募償抵戻昭絹串執跡削伴齢鞄宜噛賄賂房慮託却緒需璧致避描刊逃扱奥併膝傾緩覗奏娠妊贈択還繰抑懸称盤控宛充渋岐鈴埼囚譲雇免群枠銃仙邦御慎棋躍謙阜片項斐隆圏拒稲奪鋼腫甲虚壁祉拉敏吹唱衝戒兼薄堀剤雅排孝頻駆俊嬉誉茂殿殖隣麺繁巡柱携褒駐顧犠獲鋭敷妖透棄凄至拠蜂儀炭潜偽畑蛍拳酎郷蜜仁遜伺侵嘘鉱喧徹瀬嘩墟措誠虎艦撤樹包析弧到軸賑挑焦掘紛範括握枢揚潟芝肝餅喪網克泊双柄哲斎綱袋揺滑堅暫糾荒襲惹朗摩趣懲慰懇晶筒滅威距露炉柔琴垣即滋牧泰旨刷珍籍瞬泡棟穏孔椅菊綿魔寮鳩鈍鍛碁賜癖穂吾鍵猿誇瞳寧幽架黙斬帝俵租錬阻盆歳零幣箸瞭崖炊粧墜欺扉滴塀霧扇恨帽憎佐挿伊詐如唇婆掌哀虹爽憩煎尺砕粘畳胴巾芯柳遂蓄脇咲賢彩隙培踊闇斜鉢霜穫麻騎辱畜溶蚊帳塗貼殴輝憶悔耐盾蛇班餓飢迅脅尽概拘煮覆駒慌謀鶴拓衰奨抽淡礎陛浸劣勘隔蹴桑尼珠壇陶刈悟妃准唯剛征誓俗潤偶巧鰐把駄洞伯唐彰漫諮廷蟹堰漂淀堤后疫翻鬱涯銘仰壺簿亭訂壮軌奮峰墳搬邪又肯浦沸瓶召貞亮襟隅郡燥釈肪脂偉蓮慈塚耕媛挟邸喚苗隻膚軟郊頂濯渦聡枯芳祥呂偏茨陥鎖賠恒綾没擁遭噴殊倫陳隼乃輔猟唆怠惰覇須牲秩孤慢貫糧颯蘇膨遇諭随胡搭錦鯉胞浄帥諒蒙曙惨稿啓披繊徐葵騰据莉緯瓜虐戴艇丹緋舗壌駿剰寛且顕杏栞欄庶冠酷叙逸紋阿愚尚拐悠勲疎謡栽践呈傲疾酬茜呆鎌粛茎痴哺荘鯨卸累伏虜循粗凝栓瑛旦奉遼郭抹佳惜憂悼癒栃龍弥髄勿傍愉赴昌憾朴該之鎮尿賓那匠拍縛飽柴蝶弦凛庸錯轄悦窮嘉弊遥洪紳呉穀摂寂宰陵凡尉靖恭縫舶搾猶窒碑智坪盲醸萌凹弔凸烏敢堕鼓衡伐酵閲遮腸乙楓膜紺蒼哉峡賊旋俸喝蚕羅脊槽遍胎陪扶迭鶏瑞暁剖凌藩譜璃淑傑殻瑠錠媒濁赦戯享嘱肖憤朽奔帆菅酌慨椎窃硫亜屯岬鋳拙詠慶酪篤侮堪禍雌睦胆擬梓漆閑卑姻峠忌曹吟礁沙蔑汰紡遷甚浪崇煩款蛮廉劾某矯痢逝漸升婿匿謹藍桟庄殉坑罷妄漣藻泌唄畔倹拷醜冥渓寡慕駅摘跳擦封斉沈撲裂潮貢刃砲笠竜拶縁忍釣狐吉遡粒髪丘斗肢寸謎桃梨姫挨娯侍叱叫芽嵐雷塔朱翼頃菌鐘舟嫁暦曇也塾呪湿稼翔賭霊溝狩脚澄塊狂嬢裸岳磨陰肌魂矛眺硬卓凶滝墨";

const ALL_KANJIS_INDEX_MAP = new Map();
for (let i = 0; i < ALL_KANJIS_STRING.length; i++) {
  const c = ALL_KANJIS_STRING[i];
  if (!ALL_KANJIS_INDEX_MAP.has(c)) {
    ALL_KANJIS_INDEX_MAP.set(c, i);
  }
}

// Check if a search query is a single kanji character
function isSingleKanjiSearch(str) {
  if (!str) return false;
  const t = str.trim();
  if (Array.from(t).length !== 1) return false;
  return ALL_KANJIS_INDEX_MAP.has(t) || /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF\u3005]/.test(t);
}

// Extract comma/slash-separated kanji variants for a vocabulary word (e.g. "お幾つ, 御幾つ" -> [["幾"], ["御", "幾"]])
function getWordKanjiVariants(word) {
  if (!word) return [];
  const kanjiField = (word.kanji && typeof word.kanji === 'string') ? word.kanji.trim() : '';
  const japaneseField = (word.japanese && typeof word.japanese === 'string') ? word.japanese.trim() : '';

  const splitVariants = (str) => {
    if (!str) return [];
    return str
      .split(/[,，、\/]+/)
      .map(seg => extractKanjis(seg))
      .filter(arr => arr.length > 0);
  };

  const kanjiFieldVariants = splitVariants(kanjiField);
  if (kanjiFieldVariants.length > 0) {
    return kanjiFieldVariants;
  }
  return splitVariants(japaneseField);
}

// Extract kanji metadata and count of other kanjis relative to targetKanji
function getWordKanjiMeta(word, targetKanji) {
  if (!word) {
    return { kanjis: [], hasTarget: false, otherKanjis: [], otherCount: 0, totalOtherCount: 0, otherIndices: [] };
  }
  const variants = getWordKanjiVariants(word);
  const allKanjis = getWordKanjis(word);
  const hasTarget = variants.some(v => v.includes(targetKanji)) ||
                    allKanjis.includes(targetKanji) ||
                    (typeof word.kanji === 'string' && word.kanji.includes(targetKanji)) ||
                    (typeof word.japanese === 'string' && word.japanese.includes(targetKanji));

  // If comma-separated kanji forms exist, evaluate other-kanji count against the best matching form
  let kanjis = allKanjis;
  if (hasTarget && variants.length > 1) {
    const matchingVariants = variants.filter(v => v.includes(targetKanji));
    if (matchingVariants.length > 0) {
      matchingVariants.sort((a, b) => a.filter(k => k !== targetKanji).length - b.filter(k => k !== targetKanji).length);
      kanjis = matchingVariants[0];
    }
  }

  const rawText = ((word.kanji && word.kanji.trim()) ? word.kanji : "") + " " + (word.japanese || "");
  const allMatches = rawText.match(KANJI_CHAR_REGEX) || [];
  const otherKanjis = kanjis.filter(k => k !== targetKanji);
  const totalOtherMatches = (variants.length > 1 && matchingTextCountAvailable(variants, targetKanji))
    ? otherKanjis
    : allMatches.filter(k => k !== targetKanji);
  const otherIndices = otherKanjis.map(k => ALL_KANJIS_INDEX_MAP.has(k) ? ALL_KANJIS_INDEX_MAP.get(k) : 999999).sort((a, b) => a - b);
  return {
    kanjis,
    hasTarget,
    otherKanjis,
    otherCount: otherKanjis.length,
    totalOtherCount: totalOtherMatches.length,
    otherIndices
  };
}

function matchingTextCountAvailable(variants, targetKanji) {
  return variants.some(v => v.includes(targetKanji));
}

// Comparator to sort words in ascending order of other kanji count, then other kanji learning order, then reading
function sortWordsByOtherKanjiCount(itemA, itemB, targetKanji) {
  const metaA = itemA._kanjiMeta || getWordKanjiMeta(itemA.word || itemA, itemA.targetKanji || targetKanji);
  const metaB = itemB._kanjiMeta || getWordKanjiMeta(itemB.word || itemB, itemB.targetKanji || targetKanji);

  // 1. Ascending order of count of other kanjis
  if (metaA.otherCount !== metaB.otherCount) {
    return metaA.otherCount - metaB.otherCount;
  }
  // 1b. Total other kanji occurrences as secondary count
  if (metaA.totalOtherCount !== metaB.totalOtherCount) {
    return metaA.totalOtherCount - metaB.totalOtherCount;
  }
  // 2. Earliest learned other kanjis according to user's All Kanjis list
  const maxLen = Math.max(metaA.otherIndices.length, metaB.otherIndices.length);
  for (let i = 0; i < maxLen; i++) {
    const idxA = metaA.otherIndices[i] !== undefined ? metaA.otherIndices[i] : -1;
    const idxB = metaB.otherIndices[i] !== undefined ? metaB.otherIndices[i] : -1;
    if (idxA !== idxB) return idxA - idxB;
  }
  // 3. For dropdown, prefer current category if specified
  if (itemA.isCurrentCat !== undefined && itemB.isCurrentCat !== undefined) {
    if (itemA.isCurrentCat !== itemB.isCurrentCat) {
      return itemA.isCurrentCat ? -1 : 1;
    }
  }
  // 4. Japanese kana reading order
  const wordA = itemA.word || itemA;
  const wordB = itemB.word || itemB;
  return sortWordsByReading(wordA, wordB);
}

// Extract array of unique Kanji characters from a string
function extractKanjis(str) {
  if (!str || typeof str !== 'string') return [];
  const matches = str.match(KANJI_CHAR_REGEX);
  return matches ? Array.from(new Set(matches)) : [];
}

// Extract array of unique Kanji characters from a vocabulary word object
function getWordKanjis(word) {
  if (!word) return [];
  const text = ((word.kanji && word.kanji.trim()) ? word.kanji : "") + " " + (word.japanese || "");
  return extractKanjis(text);
}

// Clean reading string for alphabetical sorting (Japanese kana order)
function cleanReadingForSorting(str) {
  if (!str) return "";
  return str.replace(/[~()\[\]\-～\s]/g, "").trim().toLowerCase();
}

// Sort word objects by reading (kana), tie-broken by english
function sortWordsByReading(a, b) {
  const readingA = cleanReadingForSorting(a.japanese);
  const readingB = cleanReadingForSorting(b.japanese);
  const cmp = readingA.localeCompare(readingB, 'ja');
  if (cmp !== 0) return cmp;
  return (a.english || "").localeCompare(b.english || "");
}

// Gather candidate words based on chosen source scope: 'group', 'current', or 'all_db'
function getCandidateWordsForKanjiFilter(scope = 'group') {
  const db = getActiveDb();
  let categories = [];

  if (scope === 'current') {
    const cur = currentSettings.currentLesson;
    if (cur && cur !== 'Show All Words' && cur !== 'Multi-Category View' && cur !== 'Similar Words' && cur !== 'Same Meaning' && cur !== 'Same Romaji' && !cur.startsWith('Search Results')) {
      categories = [cur];
    } else {
      categories = getLessonsForActiveGroup();
    }
  } else if (scope === 'all_db') {
    categories = Object.keys(db).filter(k => 
      !k.endsWith(" - Hard") &&
      k !== "Search Results" &&
      k !== "Show All Words" &&
      k !== "Similar Words" &&
      k !== "Same Meaning" &&
      k !== "Same Romaji" &&
      k !== "Multi-Category View"
    );
  } else {
    // 'group' (default)
    categories = getLessonsForActiveGroup().filter(k => 
      k !== "Show All Words" &&
      k !== "Similar Words" &&
      k !== "Same Meaning" &&
      k !== "Same Romaji" &&
      k !== "Multi-Category View" &&
      !k.startsWith("Search Results")
    );
  }

  const uniqueMap = new Map();
  categories.forEach(cat => {
    const norm = db[cat] || [];
    const hard = db[cat + " - Hard"] || [];
    [...norm, ...hard].forEach(w => {
      if (!w || !w.japanese) return;
      const key = `${w.japanese.trim()}|${(w.kanji || '').trim()}|${(w.english || '').trim()}`;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, w);
      }
    });
  });

  return Array.from(uniqueMap.values());
}

// Partition candidate words according to learned kanji string into Normal and Hard lists
function partitionWordsByLearnedKanjis(candidateWords, learnedKanjiString) {
  const learnedKanjis = extractKanjis(learnedKanjiString);
  const learnedSet = new Set(learnedKanjis);

  const normalNoKanjiWords = [];
  const normalLearnedWords = [];
  const hardWords = [];
  const excludedWords = [];

  (candidateWords || []).forEach(w => {
    if (!w || !w.japanese) return;
    const kanjiVariants = getWordKanjiVariants(w);

    if (kanjiVariants.length === 0) {
      // Do not show words that don't have even a single kanji
      excludedWords.push(w);
      return;
    }

    // Consider comma-separated forms (e.g. "お幾つ, 御幾つ") independently:
    // if at least one form has all its kanjis learned, the word belongs in Normal.
    const anyVariantAllLearned = kanjiVariants.some(variant => variant.every(k => learnedSet.has(k)));
    if (anyVariantAllLearned) {
      normalLearnedWords.push(w);
    } else {
      const anyVariantHasLearned = kanjiVariants.some(variant => variant.some(k => learnedSet.has(k)));
      if (anyVariantHasLearned) {
        // Not in Normal, but at least one form has a learned kanji -> Hard
        hardWords.push(w);
      } else {
        // None of its kanjis are learned -> Excluded
        excludedWords.push(w);
      }
    }
  });

  // Sort each partition by reading
  normalLearnedWords.sort(sortWordsByReading);
  hardWords.sort(sortWordsByReading);

  const normalWords = [...normalLearnedWords];

  return {
    learnedKanjis,
    learnedSet,
    normalWords,
    normalNoKanjiWords,
    normalLearnedWords,
    hardWords,
    excludedWords
  };
}

// Open Learned Kanjis Filter / Generator Modal
function openKanjiVocabFilterModal() {
  const inputEl = document.getElementById('input-learned-kanjis');
  const targetCatEl = document.getElementById('input-learned-kanji-target-cat');
  const sourceEl = document.getElementById('select-learned-kanji-source');

  // Load remembered learned kanjis from localStorage
  const savedKanjis = localStorage.getItem('n5_learned_kanjis') || '';
  if (inputEl) {
    inputEl.value = savedKanjis;
  }

  // Pre-fill target category name
  if (targetCatEl) {
    const curCat = currentSettings.currentLesson;
    if (curCat && curCat.toLowerCase().includes('learned')) {
      targetCatEl.value = curCat;
    } else {
      targetCatEl.value = "Learned Kanjis";
    }
  }

  // Pre-select default source
  if (sourceEl) {
    sourceEl.value = 'group';
  }

  updateKanjiFilterLivePreview();
  openModal('modal-kanji-vocab-filter');

  if (inputEl) {
    setTimeout(() => {
      inputEl.focus();
      if (inputEl.value) inputEl.select();
    }, 100);
  }
}

// Update live match preview and detected kanji badge as user types
function updateKanjiFilterLivePreview() {
  const inputEl = document.getElementById('input-learned-kanjis');
  const countEl = document.getElementById('learned-kanji-detected-count');
  const summaryEl = document.getElementById('learned-kanji-preview-summary');
  const sourceEl = document.getElementById('select-learned-kanji-source');

  if (!inputEl || !countEl) return;

  const rawText = inputEl.value || '';
  const kanjis = extractKanjis(rawText);
  const count = kanjis.length;

  countEl.textContent = count === 0 ? "0 kanjis detected" : `${count} kanji${count === 1 ? '' : 's'} detected: ${kanjis.slice(0, 15).join(' ')}${count > 15 ? '...' : ''}`;

  if (count === 0) {
    if (summaryEl) {
      summaryEl.style.display = 'none';
      summaryEl.textContent = '';
    }
    return;
  }

  const scope = sourceEl ? sourceEl.value : 'group';
  const candidateWords = getCandidateWordsForKanjiFilter(scope);
  const result = partitionWordsByLearnedKanjis(candidateWords, rawText);

  if (summaryEl) {
    summaryEl.style.display = 'block';
    summaryEl.innerHTML = `<strong>Preview:</strong> ${result.normalWords.length} Normal (learned kanji only), ${result.hardWords.length} Hard, ${result.excludedWords.length} Excluded (out of ${candidateWords.length} words)`;
  }
}

// Submit generation of category from learned kanjis
function submitLearnedKanjiFilter() {
  const inputEl = document.getElementById('input-learned-kanjis');
  const targetCatEl = document.getElementById('input-learned-kanji-target-cat');
  const sourceEl = document.getElementById('select-learned-kanji-source');

  const rawText = inputEl ? inputEl.value : '';
  const kanjis = extractKanjis(rawText);

  if (kanjis.length === 0) {
    showToast("Please enter at least one learned kanji character (e.g. 末美).", "danger");
    if (inputEl) inputEl.focus();
    return;
  }

  let targetCat = (targetCatEl ? targetCatEl.value : "").trim();
  if (!targetCat) {
    targetCat = "Learned Kanjis";
  }

  const reserved = ["Show All Words", "Similar Words", "Same Meaning", "Same Romaji", "Multi-Category View", "Search Results"];
  if (reserved.includes(targetCat)) {
    showToast("This category name is reserved. Please choose another name.", "danger");
    if (targetCatEl) targetCatEl.focus();
    return;
  }

  const scope = sourceEl ? sourceEl.value : 'group';
  const candidateWords = getCandidateWordsForKanjiFilter(scope);
  const result = partitionWordsByLearnedKanjis(candidateWords, rawText);

  const db = getActiveDb();

  // Save partitioned lists in active database
  db[targetCat] = result.normalWords;
  db[targetCat + " - Hard"] = result.hardWords;

  // Persist learned kanjis input
  localStorage.setItem('n5_learned_kanjis', rawText);

  // Manage custom categories list — always keep within the SAME database & SAME group
  if (!currentSettings.customCategories) currentSettings.customCategories = [];
  if (!currentSettings.customCategories.includes(targetCat)) {
    currentSettings.customCategories.push(targetCat);
  }

  const activeGroup = currentSettings.activeDbGroup || "N5 Lessons";
  assignCustomCategoryToGroup(targetCat, activeGroup);

  // Deactivate Multi-Category view if active
  if (currentSettings.multiCategoryConfig) {
    currentSettings.multiCategoryConfig.active = false;
  }

  saveWords();

  // Select target category and reset to Normal view
  currentSettings.currentLesson = targetCat;
  currentSettings.isHard = false;
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];

  saveSettings();
  populateLessonsDropdown();

  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) selectLesson.value = targetCat;

  closeActiveModal();
  renderCards();

  showToast(`Generated "${targetCat}": ${result.normalWords.length} Normal (${result.normalNoKanjiWords.length} no kanji, ${result.normalLearnedWords.length} learned kanji), ${result.hardWords.length} Hard`, "success");
}

// --------------------------------------------------------------------------
// KANJI REPORT GENERATOR & CLIPBOARD CONTROLLER
// --------------------------------------------------------------------------

// Generate occurrence report data for specified kanjis string
function generateKanjiReportData(kanjiString, options = {}) {
  const scope = options.scope || 'group';
  const sortMode = options.sortMode || 'input';
  const dedup = options.dedup !== false;

  const targetKanjis = extractKanjis(kanjiString);
  if (targetKanjis.length === 0) {
    return { kanjis: [], rows: [], textTsv: '', textCsv: '', totalWordsScanned: 0 };
  }

  // Gather candidate words
  let candidateWords = getCandidateWordsForKanjiFilter(scope);
  if (!dedup) {
    const db = getActiveDb();
    let categories = [];
    if (scope === 'current') {
      const cur = currentSettings.currentLesson;
      if (cur && cur !== 'Show All Words' && cur !== 'Multi-Category View' && !cur.startsWith('Search Results')) {
        categories = [cur];
      } else {
        categories = getLessonsForActiveGroup();
      }
    } else if (scope === 'all_db') {
      categories = Object.keys(db).filter(k => !k.endsWith(" - Hard") && !k.startsWith("Search Results") && k !== "Show All Words" && k !== "Multi-Category View");
    } else {
      categories = getLessonsForActiveGroup().filter(k => !k.startsWith("Search Results") && k !== "Show All Words" && k !== "Multi-Category View");
    }
    const nonDedupList = [];
    categories.forEach(cat => {
      nonDedupList.push(...(db[cat] || []), ...(db[cat + " - Hard"] || []));
    });
    candidateWords = nonDedupList;
  }

  // Pre-calculate search text for each word to maximize performance
  const wordSearchList = candidateWords.map(w => {
    const text = (w.kanji && w.kanji.trim()) ? w.kanji : (w.japanese || '');
    return {
      text: text,
      word: w
    };
  });

  // Calculate occurrences and sample words for each kanji
  const rows = targetKanjis.map((k, index) => {
    let count = 0;
    const sampleWords = [];

    wordSearchList.forEach(item => {
      if (item.text.includes(k)) {
        count++;
        if (sampleWords.length < 5) {
          sampleWords.push(item.text);
        }
      }
    });

    return {
      index: index + 1,
      kanji: k,
      count: count,
      sampleWords: sampleWords
    };
  });

  // Apply sorting
  if (sortMode === 'count_desc') {
    rows.sort((a, b) => b.count - a.count || a.index - b.index);
  } else if (sortMode === 'count_asc') {
    rows.sort((a, b) => a.count - b.count || a.index - b.index);
  } else if (sortMode === 'kanji') {
    rows.sort((a, b) => a.kanji.localeCompare(b.kanji, 'ja'));
  }
  // 'input' mode preserves targetKanjis sequence exactly

  // Format TSV (standard for pasting into Excel)
  let tsv = "Kanji\tCount\r\n";
  rows.forEach(r => {
    tsv += `${r.kanji}\t${r.count}\r\n`;
  });

  // Format CSV
  let csv = "Kanji,Count\r\n";
  rows.forEach(r => {
    csv += `${r.kanji},${r.count}\r\n`;
  });

  return {
    kanjis: targetKanjis,
    rows: rows,
    textTsv: tsv,
    textCsv: csv,
    totalWordsScanned: candidateWords.length
  };
}

// Open Kanji Report Modal
function openKanjiReportModal() {
  const inputEl = document.getElementById('input-kanji-report-kanjis');
  const sourceEl = document.getElementById('select-kanji-report-source');
  const sortEl = document.getElementById('select-kanji-report-sort');

  // Load remembered learned kanjis from localStorage if empty
  const savedKanjis = localStorage.getItem('n5_learned_kanjis') || '';
  if (inputEl) {
    inputEl.value = savedKanjis;
  }

  if (sourceEl) sourceEl.value = 'group';
  if (sortEl) sortEl.value = 'input';

  updateKanjiReportLivePreview();
  openModal('modal-kanji-report');

  if (inputEl) {
    setTimeout(() => {
      inputEl.focus();
      if (inputEl.value) inputEl.select();
    }, 100);
  }
}

// Update live preview table in Kanji Report modal
function updateKanjiReportLivePreview() {
  const inputEl = document.getElementById('input-kanji-report-kanjis');
  const countEl = document.getElementById('kanji-report-detected-count');
  const containerEl = document.getElementById('kanji-report-preview-container');
  const tbodyEl = document.getElementById('kanji-report-tbody');
  const sourceEl = document.getElementById('select-kanji-report-source');
  const sortEl = document.getElementById('select-kanji-report-sort');
  const dedupEl = document.getElementById('check-kanji-report-dedup');

  if (!inputEl || !countEl) return;

  const rawText = inputEl.value || '';
  const kanjis = extractKanjis(rawText);
  const count = kanjis.length;

  countEl.textContent = count === 0 ? "0 kanjis detected" : `${count} kanji${count === 1 ? '' : 's'} detected: ${kanjis.slice(0, 15).join(' ')}${count > 15 ? '...' : ''}`;

  if (count === 0) {
    if (containerEl) containerEl.style.display = 'none';
    if (tbodyEl) tbodyEl.innerHTML = '';
    return;
  }

  const scope = sourceEl ? sourceEl.value : 'group';
  const sortMode = sortEl ? sortEl.value : 'input';
  const dedup = dedupEl ? dedupEl.checked : true;

  const report = generateKanjiReportData(rawText, { scope, sortMode, dedup });

  if (containerEl && tbodyEl) {
    containerEl.style.display = 'block';
    let html = '';
    report.rows.forEach(r => {
      const sampleText = r.sampleWords.length > 0 ? r.sampleWords.join(', ') : '<em style="color:var(--text-muted, #888); font-size: 0.75rem;">None</em>';
      html += `<tr style="border-bottom: 1px solid var(--border-color, rgba(255,255,255,0.06));">
        <td style="padding: 0.35rem 0.6rem; text-align: center; color: var(--text-secondary); font-size: 0.75rem;">${r.index}</td>
        <td style="padding: 0.35rem 0.6rem; font-weight: bold; font-size: 1.1rem; color: var(--accent);">${r.kanji}</td>
        <td style="padding: 0.35rem 0.6rem; text-align: right; font-weight: 700; font-size: 0.95rem;">${r.count}</td>
        <td style="padding: 0.35rem 0.6rem; font-size: 0.8rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 250px;" title="${r.sampleWords.join(', ')}">${sampleText}</td>
      </tr>`;
    });
    tbodyEl.innerHTML = html;
  }
}

// Copy Kanji Report data to clipboard for Excel analysis
function copyKanjiReportToClipboard(options = {}) {
  let rawText = '';
  let scope = 'group';

  if (options.sourceFromFilter) {
    const inputEl = document.getElementById('input-learned-kanjis');
    const sourceEl = document.getElementById('select-learned-kanji-source');
    rawText = inputEl ? inputEl.value : '';
    scope = sourceEl ? sourceEl.value : 'group';
  } else {
    const inputEl = document.getElementById('input-kanji-report-kanjis') || document.getElementById('input-learned-kanjis');
    const sourceEl = document.getElementById('select-kanji-report-source');
    rawText = inputEl ? inputEl.value : '';
    scope = sourceEl ? sourceEl.value : 'group';
  }

  if (!rawText.trim()) {
    rawText = localStorage.getItem('n5_learned_kanjis') || '';
  }

  const kanjis = extractKanjis(rawText);
  if (kanjis.length === 0) {
    showToast("Please enter at least one kanji character (e.g. 末美).", "danger");
    const inputEl = document.getElementById('input-kanji-report-kanjis') || document.getElementById('input-learned-kanjis');
    if (inputEl) inputEl.focus();
    return false;
  }

  const sortEl = document.getElementById('select-kanji-report-sort');
  const dedupEl = document.getElementById('check-kanji-report-dedup');
  const csvEl = document.getElementById('check-kanji-report-csv');

  const sortMode = options.sortMode || (sortEl ? sortEl.value : 'input');
  const dedup = dedupEl ? dedupEl.checked : true;
  const useCsv = options.format === 'csv' || (csvEl ? csvEl.checked : false);

  const report = generateKanjiReportData(rawText, {
    scope: options.scope || scope,
    sortMode: sortMode,
    dedup: dedup
  });

  const textToCopy = useCsv ? report.textCsv : report.textTsv;
  const formatName = useCsv ? "CSV" : "Excel format (Tab-separated)";
  const successMsg = `Copied Kanji Report (${report.rows.length} kanjis) to clipboard in ${formatName}!`;

  // Write to clipboard with fallback
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        showToast(successMsg, "success");
      })
      .catch(() => {
        fallbackCopyReportToClipboard(textToCopy, successMsg);
      });
  } else {
    fallbackCopyReportToClipboard(textToCopy, successMsg);
  }

  // Persist input to localStorage
  localStorage.setItem('n5_learned_kanjis', rawText);

  return true;
}

function fallbackCopyReportToClipboard(text, successMsg) {
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    if (successful) {
      showToast(successMsg, "success");
    } else {
      showToast("Could not access clipboard automatically. Please copy manually.", "danger");
    }
  } catch (err) {
    showToast("Failed to copy report to clipboard.", "danger");
  }
}

// ==========================================================================
// LESSON BULK VOCABULARY COPY & UPDATE SYSTEM (CL & ICL)
// ==========================================================================

// Get configured number of categories for CL & ICL (Default: 3)
function getClCategoryCount() {
  const saved = localStorage.getItem('cl_category_count');
  if (saved !== null) {
    const parsed = parseInt(saved, 10);
    if (!isNaN(parsed) && parsed >= 1) {
      return parsed;
    }
  }
  return 3; // Default is 3
}

// Set configured number of categories for CL & ICL
function setClCategoryCount(count) {
  const val = Math.max(1, Math.min(50, parseInt(count, 10) || 3));
  localStorage.setItem('cl_category_count', String(val));
  if (typeof currentSettings !== 'undefined' && currentSettings) {
    currentSettings.clCategoryCount = val;
  }
  syncClCategoryCountUI(val);
}

// Synchronize all CL category count inputs and tooltips in UI
function syncClCategoryCountUI(count) {
  const num = typeof count === 'number' && count >= 1 ? count : getClCategoryCount();
  
  const elDesktop = document.getElementById('input-cl-cat-count');
  if (elDesktop && parseInt(elDesktop.value, 10) !== num) {
    elDesktop.value = num;
  }
  const elMobile = document.getElementById('input-cl-cat-count-mobile');
  if (elMobile && parseInt(elMobile.value, 10) !== num) {
    elMobile.value = num;
  }
  const elModal = document.getElementById('input-cl-cat-count-modal');
  if (elModal && parseInt(elModal.value, 10) !== num) {
    elModal.value = num;
  }

  // Update button tooltips
  const btnCL = document.getElementById('btn-copy-lesson-cl');
  const btnCLMobile = document.getElementById('btn-copy-lesson-cl-mobile');
  const btnICL = document.getElementById('btn-import-lesson-icl');
  const btnICLMobile = document.getElementById('btn-import-lesson-icl-mobile');
  
  const clTitle = `Copy vocabulary of ${num} ${num === 1 ? 'category' : 'categories'} starting from current (CL)`;
  const iclTitle = `Update vocabulary of ${num} ${num === 1 ? 'category' : 'categories'} (ICL)`;

  if (btnCL) btnCL.title = clTitle;
  if (btnCLMobile) btnCLMobile.title = clTitle;
  if (btnICL) btnICL.title = iclTitle;
  if (btnICLMobile) btnICLMobile.title = iclTitle;
}

// Get the sequence of N target categories starting from current category in custom/display order
function getTargetCategoriesForCL(count) {
  const currentCat = currentSettings.currentLesson;
  if (!currentCat || currentCat === 'Show All Words' || currentCat === 'Multi-Category View' || currentCat === 'Same Meaning' || currentCat === 'Same Romaji' || currentCat === 'Search Results' || currentCat === 'Similar Words') {
    return [];
  }
  
  const num = typeof count === 'number' && count >= 1 ? count : getClCategoryCount();
  const orderedCats = getOrderedCategoriesForActiveGroup();
  
  if (!orderedCats || orderedCats.length === 0) {
    return [currentCat];
  }
  
  let startIndex = orderedCats.indexOf(currentCat);
  if (startIndex === -1) {
    const currentClean = cleanCategoryNameForUI(currentCat);
    startIndex = orderedCats.findIndex(c => cleanCategoryNameForUI(c) === currentClean);
  }
  
  if (startIndex === -1) {
    return [currentCat];
  }
  
  const result = [];
  for (let i = 0; i < num; i++) {
    const idx = startIndex + i;
    if (idx < orderedCats.length) {
      result.push(orderedCats[idx]);
    } else {
      break;
    }
  }
  
  return result.length > 0 ? result : [currentCat];
}

// Serialize single word object to 4-line block (or 5 lines if tags exist)
function serializeCLWord(w) {
  if (!w) return "";
  const jp = (w.japanese || '').trim();
  const eng = (w.english || '').trim();
  const romaji = (w.romaji || '').trim();
  const kanji = (w.kanji && w.kanji.trim()) ? w.kanji.trim() : jp;
  const hasTags = Array.isArray(w.tags) && w.tags.length > 0;
  if (hasTags) {
    const tagsStr = w.tags.map(t => t.trim()).filter(Boolean).join(', ');
    return `${jp}\n${eng}\n${romaji}\n${kanji}\n${tagsStr}`;
  }
  return `${jp}\n${eng}\n${romaji}\n${kanji}`;
}

// Serialize categories into CL format (with `=== Category ===` headers if multi-category)
function serializeLessonCL(categoriesOrCategory) {
  let categories = [];
  if (Array.isArray(categoriesOrCategory)) {
    categories = categoriesOrCategory;
  } else if (typeof categoriesOrCategory === 'string') {
    categories = [categoriesOrCategory];
  } else {
    categories = getTargetCategoriesForCL();
  }

  if (!categories || categories.length === 0) {
    return null;
  }

  // Filter out any virtual categories
  const validCategories = categories.filter(cat => 
    cat && cat !== 'Show All Words' && cat !== 'Multi-Category View' && 
    cat !== 'Same Meaning' && cat !== 'Same Romaji' && 
    cat !== 'Search Results' && cat !== 'Similar Words'
  );

  if (validCategories.length === 0) {
    return null;
  }

  const db = getActiveDb();
  const inOrig = isInOriginalOrder();
  let totalNormalCount = 0;
  let totalHardCount = 0;
  const categoryBlocks = [];

  validCategories.forEach(cat => {
    const normalWords = inOrig
      ? (Array.isArray(currentOriginalWordsDb[cat]) ? currentOriginalWordsDb[cat] : [])
      : (Array.isArray(db[cat]) ? db[cat] : []);
    const hardKey = cat + " - Hard";
    const hardWords = inOrig ? [] : (Array.isArray(db[hardKey]) ? db[hardKey] : []);

    totalNormalCount += normalWords.length;
    totalHardCount += hardWords.length;

    const normalBlocks = normalWords.map(serializeCLWord).filter(Boolean).join('\n\n');
    const hardBlocks = hardWords.map(serializeCLWord).filter(Boolean).join('\n\n');

    let body = "";
    if (inOrig) {
      body = normalBlocks;
    } else if (normalBlocks && hardBlocks) {
      body = `${normalBlocks}\n\n--- hard ---\n\n${hardBlocks}`;
    } else if (normalBlocks && !hardBlocks) {
      body = `${normalBlocks}\n\n--- hard ---`;
    } else if (!normalBlocks && hardBlocks) {
      body = `--- hard ---\n\n${hardBlocks}`;
    } else {
      body = `--- hard ---`;
    }

    if (validCategories.length > 1) {
      categoryBlocks.push(`=== ${cat} ===\n\n${body}`);
    } else {
      categoryBlocks.push(body);
    }
  });

  const fullText = categoryBlocks.join('\n\n\n') + '\n';

  return {
    text: fullText,
    normalCount: totalNormalCount,
    hardCount: totalHardCount,
    categoryCount: validCategories.length,
    categories: validCategories
  };
}

// Copy Current Lesson(s) to Clipboard (CL button)
function copyCurrentLessonCL() {
  const currentCat = currentSettings.currentLesson;
  if (!currentCat || currentCat === 'Show All Words' || currentCat === 'Multi-Category View' || currentCat === 'Same Meaning' || currentCat === 'Same Romaji' || currentCat === 'Search Results' || currentCat === 'Similar Words') {
    showToast("Please select a specific lesson/category to copy (CL).", "warning");
    return;
  }

  const num = getClCategoryCount();
  const targetCats = getTargetCategoriesForCL(num);
  const res = serializeLessonCL(targetCats);
  if (!res) {
    showToast("No words found in targeted categories to copy.", "warning");
    return;
  }

  const textToCopy = res.text;
  const totalCount = res.normalCount + res.hardCount;
  
  let successMsg = "";
  if (res.categories.length > 1) {
    const names = res.categories.map(c => `"${cleanCategoryNameForUI(c)}"`).join(', ');
    successMsg = `Copied ${totalCount} vocab words (${res.normalCount} Normal, ${res.hardCount} Hard) across ${res.categories.length} categories (${names}) to clipboard!`;
  } else {
    const cleanName = cleanCategoryNameForUI(res.categories[0] || currentCat);
    successMsg = `Copied ${totalCount} vocab words (${res.normalCount} Normal, ${res.hardCount} Hard) from "${cleanName}" to clipboard!`;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        showToast(successMsg, "success");
      })
      .catch(() => {
        fallbackCopyReportToClipboard(textToCopy, successMsg);
      });
  } else {
    fallbackCopyReportToClipboard(textToCopy, successMsg);
  }
}

// Helper to parse a single category's text block divided by `--- hard ---`
function parseSingleCategoryICL(text) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    return { normalWords: [], hardWords: [], hasDivider: false };
  }
  const dividerRegex = /^\s*-{3,}\s*hard\s*-{3,}\s*$/mi;
  const match = text.match(dividerRegex);
  if (match) {
    const idx = match.index;
    const normalPart = text.substring(0, idx).trim();
    const hardPart = text.substring(idx + match[0].length).trim();
    return {
      normalWords: parseWords(normalPart),
      hardWords: parseWords(hardPart),
      hasDivider: true
    };
  } else {
    return {
      normalWords: parseWords(text.trim()),
      hardWords: [],
      hasDivider: false
    };
  }
}

// Parse ICL input text supporting multiple categories separated by `=== Category Name ===`
function parseICLText(rawText) {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return {
      isMulti: false,
      categories: [],
      normalWords: [],
      hardWords: [],
      totalNormalCount: 0,
      totalHardCount: 0
    };
  }

  const categoryHeaderRegex = /^\s*={3,}\s*(?:Category:\s*)?(.+?)\s*={3,}\s*$/gim;
  const headerMatches = [];
  let m;
  while ((m = categoryHeaderRegex.exec(rawText)) !== null) {
    headerMatches.push({
      header: m[0],
      name: m[1].trim(),
      index: m.index,
      length: m[0].length
    });
  }

  // If category headers were found:
  if (headerMatches.length > 0) {
    const parsedCategories = [];
    for (let i = 0; i < headerMatches.length; i++) {
      const currentHeader = headerMatches[i];
      const startIdx = currentHeader.index + currentHeader.length;
      const endIdx = (i + 1 < headerMatches.length) ? headerMatches[i + 1].index : rawText.length;
      const categoryBlockText = rawText.substring(startIdx, endIdx).trim();

      const singleParsed = parseSingleCategoryICL(categoryBlockText);
      parsedCategories.push({
        categoryName: currentHeader.name,
        normalWords: singleParsed.normalWords,
        hardWords: singleParsed.hardWords,
        hasDivider: singleParsed.hasDivider
      });
    }

    const totalNormal = parsedCategories.reduce((sum, c) => sum + c.normalWords.length, 0);
    const totalHard = parsedCategories.reduce((sum, c) => sum + c.hardWords.length, 0);

    return {
      isMulti: true,
      categories: parsedCategories,
      normalWords: parsedCategories[0] ? parsedCategories[0].normalWords : [],
      hardWords: parsedCategories[0] ? parsedCategories[0].hardWords : [],
      hasDivider: parsedCategories.some(c => c.hasDivider),
      totalNormalCount: totalNormal,
      totalHardCount: totalHard
    };
  } else {
    // Single category without header
    const single = parseSingleCategoryICL(rawText);
    return {
      isMulti: false,
      categories: [{
        categoryName: currentSettings.currentLesson,
        normalWords: single.normalWords,
        hardWords: single.hardWords,
        hasDivider: single.hasDivider
      }],
      normalWords: single.normalWords,
      hardWords: single.hardWords,
      hasDivider: single.hasDivider,
      totalNormalCount: single.normalWords.length,
      totalHardCount: single.hardWords.length
    };
  }
}

// Check if a word was modified between old and new blocks
function isWordChanged(oldW, newW) {
  if (!oldW || !newW) return false;
  
  const oldJp = (oldW.japanese || '').trim();
  const newJp = (newW.japanese || '').trim();
  if (oldJp !== newJp) return true;

  const oldEng = (oldW.english || '').trim();
  const newEng = (newW.english || '').trim();
  if (oldEng !== newEng) return true;

  const oldRom = (oldW.romaji || '').trim();
  const newRom = (newW.romaji || '').trim();
  if (oldRom !== newRom) return true;

  const oldKanjiEff = (oldW.kanji && oldW.kanji.trim()) ? oldW.kanji.trim() : oldJp;
  const newKanjiEff = (newW.kanji && newW.kanji.trim()) ? newW.kanji.trim() : newJp;
  if (oldKanjiEff !== newKanjiEff) return true;

  const oldTags = (Array.isArray(oldW.tags) ? oldW.tags : []).map(t => t.trim()).filter(Boolean).sort().join(',');
  const newTags = (Array.isArray(newW.tags) ? newW.tags : []).map(t => t.trim()).filter(Boolean).sort().join(',');
  if (oldTags !== newTags) return true;

  return false;
}

// Identify which words were changed when replacing word lists
function findChangedWords(oldWordsList, newWordsList) {
  const changes = [];
  if (!Array.isArray(oldWordsList) || !Array.isArray(newWordsList)) return changes;

  const usedNewIndices = new Set();
  
  // 1. Match by exact (japanese + english)
  for (let i = 0; i < oldWordsList.length; i++) {
    const oldW = oldWordsList[i];
    const oldJp = (oldW.japanese || '').trim().toLowerCase();
    const oldEng = (oldW.english || '').trim().toLowerCase();
    
    // Check same index first if it matches
    if (i < newWordsList.length && !usedNewIndices.has(i)) {
      const newW = newWordsList[i];
      const newJp = (newW.japanese || '').trim().toLowerCase();
      const newEng = (newW.english || '').trim().toLowerCase();
      if (oldJp === newJp && oldEng === newEng) {
        usedNewIndices.add(i);
        if (isWordChanged(oldW, newW)) {
          changes.push({ oldW, newW });
        }
        continue;
      }
    }
    
    // Look across all newWords for matching (japanese + english)
    let found = false;
    for (let j = 0; j < newWordsList.length; j++) {
      if (usedNewIndices.has(j)) continue;
      const newW = newWordsList[j];
      const newJp = (newW.japanese || '').trim().toLowerCase();
      const newEng = (newW.english || '').trim().toLowerCase();
      if (oldJp === newJp && oldEng === newEng) {
        usedNewIndices.add(j);
        found = true;
        if (isWordChanged(oldW, newW)) {
          changes.push({ oldW, newW });
        }
        break;
      }
    }
    if (found) continue;
    
    // 2. Match by exact japanese (reading unchanged, english might have minor edit)
    for (let j = 0; j < newWordsList.length; j++) {
      if (usedNewIndices.has(j)) continue;
      const newW = newWordsList[j];
      const newJp = (newW.japanese || '').trim().toLowerCase();
      if (oldJp === newJp) {
        usedNewIndices.add(j);
        found = true;
        if (isWordChanged(oldW, newW)) {
          changes.push({ oldW, newW });
        }
        break;
      }
    }
    if (found) continue;

    // 3. Match by exact english (reading might have minor typo fix)
    for (let j = 0; j < newWordsList.length; j++) {
      if (usedNewIndices.has(j)) continue;
      const newW = newWordsList[j];
      const newEng = (newW.english || '').trim().toLowerCase();
      if (oldEng === newEng) {
        usedNewIndices.add(j);
        found = true;
        if (isWordChanged(oldW, newW)) {
          changes.push({ oldW, newW });
        }
        break;
      }
    }
  }
  
  return changes;
}

// Open ICL Modal
function openImportLessonICLModal() {
  const currentCat = currentSettings.currentLesson;
  if (!currentCat || currentCat === 'Show All Words' || currentCat === 'Multi-Category View' || currentCat === 'Same Meaning' || currentCat === 'Same Romaji' || currentCat === 'Search Results' || currentCat === 'Similar Words') {
    showToast("Please select a specific lesson/category to update (ICL).", "warning");
    return;
  }

  const num = getClCategoryCount();
  const targetCats = getTargetCategoriesForCL(num);

  const titleCat = document.getElementById('icl-target-cat-name');
  if (titleCat) {
    if (targetCats.length > 1) {
      const names = targetCats.map(c => cleanCategoryNameForUI(c)).join(', ');
      titleCat.textContent = `${targetCats.length} Categories (${names})`;
    } else {
      titleCat.textContent = cleanCategoryNameForUI(currentCat);
    }
  }

  const modalCountInput = document.getElementById('input-cl-cat-count-modal');
  if (modalCountInput) {
    modalCountInput.value = num;
  }

  const inputEl = document.getElementById('input-import-lesson-icl');
  if (inputEl) {
    inputEl.value = '';
  }

  updateICLLivePreview();
  openModal('modal-import-lesson-icl');

  if (inputEl) {
    setTimeout(() => {
      inputEl.focus();
    }, 100);
  }
}

// Load current lesson's words into ICL editor
function loadCurrentWordsIntoICL() {
  const num = getClCategoryCount();
  const targetCats = getTargetCategoriesForCL(num);
  const res = serializeLessonCL(targetCats);
  const inputEl = document.getElementById('input-import-lesson-icl');
  if (res && inputEl) {
    inputEl.value = res.text;
    updateICLLivePreview();
    const countDesc = res.categoryCount > 1 ? `${res.categoryCount} categories` : `category "${cleanCategoryNameForUI(res.categories[0])}"`;
    showToast(`Loaded ${res.normalCount + res.hardCount} words across ${countDesc} into editor.`, "info");
  }
}

// Update live badge and preview inside ICL modal
function updateICLLivePreview() {
  const inputEl = document.getElementById('input-import-lesson-icl');
  const badgeEl = document.getElementById('icl-detected-badge');
  const summaryEl = document.getElementById('icl-preview-summary');
  if (!inputEl) return;

  const num = getClCategoryCount();
  const targetCats = getTargetCategoriesForCL(num);
  const targetNamesStr = targetCats.map(c => `<strong>${cleanCategoryNameForUI(c)}</strong>`).join(', ');

  const titleCat = document.getElementById('icl-target-cat-name');
  if (titleCat) {
    if (targetCats.length > 1) {
      const names = targetCats.map(c => cleanCategoryNameForUI(c)).join(', ');
      titleCat.textContent = `${targetCats.length} Categories (${names})`;
    } else {
      titleCat.textContent = cleanCategoryNameForUI(currentSettings.currentLesson);
    }
  }

  const rawText = inputEl.value || '';
  if (!rawText.trim()) {
    if (badgeEl) badgeEl.textContent = '0 Categories (0 Normal, 0 Hard)';
    if (summaryEl) {
      summaryEl.innerHTML = `Targeting ${targetCats.length} ${targetCats.length === 1 ? 'category' : 'categories'}: ${targetNamesStr}. Click <strong>Load Current Words</strong> to edit current contents, or paste updated words below.`;
    }
    return;
  }

  const parsed = parseICLText(rawText);
  if (parsed.isMulti) {
    if (badgeEl) {
      badgeEl.textContent = `${parsed.categories.length} Categories (${parsed.totalNormalCount} Normal, ${parsed.totalHardCount} Hard)`;
    }
    if (summaryEl) {
      const catDetails = parsed.categories.map(c => `<strong>${cleanCategoryNameForUI(c.categoryName)}</strong> (${c.normalWords.length} N / ${c.hardWords.length} H)`).join(', ');
      summaryEl.innerHTML = `Detected <strong>${parsed.categories.length} categories</strong>: ${catDetails}. Click <strong>Update Lesson Words</strong> to apply changes.`;
    }
  } else {
    if (badgeEl) {
      badgeEl.textContent = `1 Category (${parsed.totalNormalCount} Normal, ${parsed.totalHardCount} Hard)`;
    }
    if (summaryEl) {
      summaryEl.innerHTML = `Detected <strong>${parsed.totalNormalCount} Normal</strong> and <strong>${parsed.totalHardCount} Hard</strong> words for current category (<strong>${cleanCategoryNameForUI(currentSettings.currentLesson)}</strong>). Click <strong>Update Lesson Words</strong> to apply changes.`;
    }
  }
}

// Submit ICL: replace words in target category/categories
function submitImportLessonICL() {
  const currentCat = currentSettings.currentLesson;
  if (!currentCat || currentCat === 'Show All Words' || currentCat === 'Multi-Category View' || currentCat === 'Same Meaning' || currentCat === 'Same Romaji' || currentCat === 'Search Results' || currentCat === 'Similar Words') {
    showToast("Please select a specific lesson/category to update (ICL).", "warning");
    return false;
  }

  const inputEl = document.getElementById('input-import-lesson-icl');
  if (!inputEl) return false;

  const rawText = inputEl.value || '';
  if (!rawText.trim()) {
    showToast("Please paste vocabulary words to update.", "danger");
    inputEl.focus();
    return false;
  }

  const parsed = parseICLText(rawText);
  if (parsed.totalNormalCount === 0 && parsed.totalHardCount === 0) {
    showToast("No valid vocabulary words detected. Each block needs at least 3 or 4 lines.", "danger");
    return false;
  }

  const db = getActiveDb();
  const num = getClCategoryCount();
  const targetCatsSequence = getTargetCategoriesForCL(num);

  // Map parsed category blocks to active database category keys
  const categoriesToUpdate = [];
  if (parsed.isMulti) {
    for (let i = 0; i < parsed.categories.length; i++) {
      const item = parsed.categories[i];
      let resolvedKey = null;

      // 1. Direct key match in db
      if (db[item.categoryName] !== undefined || db[item.categoryName + " - Hard"] !== undefined) {
        resolvedKey = item.categoryName;
      } else {
        // 2. Clean UI name match against all known categories
        const cleanItemName = cleanCategoryNameForUI(item.categoryName).toLowerCase();
        for (const k in db) {
          if (cleanCategoryNameForUI(k).toLowerCase() === cleanItemName) {
            resolvedKey = k.endsWith(" - Hard") ? k.replace(" - Hard", "") : k;
            break;
          }
        }
      }

      // 3. Positional fallback from targetCatsSequence
      if (!resolvedKey && i < targetCatsSequence.length) {
        resolvedKey = targetCatsSequence[i];
      }

      // 4. Default to raw name
      if (!resolvedKey) {
        resolvedKey = item.categoryName;
      }

      categoriesToUpdate.push({
        categoryKey: resolvedKey,
        normalWords: item.normalWords,
        hardWords: item.hardWords
      });
    }
  } else {
    // Single category without header
    categoriesToUpdate.push({
      categoryKey: currentCat,
      normalWords: parsed.categories[0].normalWords,
      hardWords: parsed.categories[0].hardWords
    });
  }

  const allChanges = [];
  const updatedCategoryKeys = new Set();

  const inOrig = isInOriginalOrder();
  categoriesToUpdate.forEach(item => {
    const catKey = item.categoryKey;
    if (inOrig) {
      const mergedOrig = [...item.normalWords, ...item.hardWords];
      currentOriginalWordsDb[catKey] = mergedOrig;
      updatedCategoryKeys.add(catKey);
      return;
    }

    const hardKey = catKey + " - Hard";
    updatedCategoryKeys.add(catKey);
    updatedCategoryKeys.add(hardKey);

    const oldNormalWords = Array.isArray(db[catKey]) ? [...db[catKey]] : [];
    const oldHardWords = Array.isArray(db[hardKey]) ? [...db[hardKey]] : [];

    const normalChanges = findChangedWords(oldNormalWords, item.normalWords);
    const hardChanges = findChangedWords(oldHardWords, item.hardWords);
    allChanges.push(...normalChanges, ...hardChanges);

    // Apply updates directly to active db
    db[catKey] = item.normalWords;
    db[hardKey] = item.hardWords;
  });

  // Persist and refresh UI
  saveWords();
  clearAllStateCaches();
  renderCards();
  if (typeof updateStatsPanel === 'function') {
    updateStatsPanel();
  }
  closeActiveModal();

  const totalNormalUpdated = categoriesToUpdate.reduce((s, c) => s + c.normalWords.length, 0);
  const totalHardUpdated = categoriesToUpdate.reduce((s, c) => s + c.hardWords.length, 0);

  let feedback = "";
  if (categoriesToUpdate.length > 1) {
    const names = categoriesToUpdate.map(c => `"${cleanCategoryNameForUI(c.categoryKey)}"`).join(', ');
    feedback = `Updated ${categoriesToUpdate.length} categories (${names}): ${totalNormalUpdated} Normal, ${totalHardUpdated} Hard words.`;
  } else {
    const cleanName = cleanCategoryNameForUI(categoriesToUpdate[0].categoryKey);
    feedback = `Updated "${cleanName}": ${totalNormalUpdated} Normal, ${totalHardUpdated} Hard words.`;
  }

  showToast(feedback, "success");
  return true;
}


// CUSTOM DISPLAY MODE ENGINE & MODAL CONTROLLER
// --------------------------------------------------------------------------

function renderCustomWordLines(containerElement, word, config) {
  const cfg = config || currentSettings.customDisplayConfig || DEFAULT_SETTINGS.customDisplayConfig;
  const count = Math.min(4, Math.max(1, parseInt(cfg.lineCount, 10) || 3));
  const lines = (cfg.lines || ["english", "japanese", "romaji", "kanji"]).slice(0, count);
  const bigChoice = cfg.bigText || "line1";

  let hasAnyBig = false;
  lines.forEach((lineType, lIdx) => {
    const isBig = (bigChoice === `line${lIdx + 1}`) || (bigChoice === lineType);
    if (isBig) hasAnyBig = true;

    const lineDiv = document.createElement('div');
    let text = "";
    let cls = "";
    if (lineType === "japanese") {
      text = word.japanese || "";
      cls = "card-japanese";
    } else if (lineType === "english") {
      text = word.english || "";
      cls = "card-english";
    } else if (lineType === "romaji") {
      text = word.romaji || "";
      cls = "card-romaji";
    } else if (lineType === "kanji") {
      text = word.kanji || word.japanese || "";
      cls = "card-kanji";
    }
    lineDiv.className = `custom-line custom-line-${lIdx + 1} ${cls} ${isBig ? 'custom-big' : 'custom-small'}`;
    lineDiv.textContent = text;
    containerElement.appendChild(lineDiv);
  });

  if (!hasAnyBig) {
    containerElement.classList.add('no-big');
  } else {
    containerElement.classList.remove('no-big');
  }
}

function updateCustomDisplayGearButtonVisibility() {
  const btn = document.getElementById('btn-custom-disp-gear');
  if (!btn) return;
  if (currentSettings.displayMode === 'custom') {
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

function openCustomDisplayModal() {
  const cfg = currentSettings.customDisplayConfig || DEFAULT_SETTINGS.customDisplayConfig;
  const lineCountSelect = document.getElementById('custom-disp-line-count');
  const line1Select = document.getElementById('custom-disp-line1');
  const line2Select = document.getElementById('custom-disp-line2');
  const line3Select = document.getElementById('custom-disp-line3');
  const line4Select = document.getElementById('custom-disp-line4');
  const bigTextSelect = document.getElementById('custom-disp-big-text');
  const fontScaleSelect = document.getElementById('custom-disp-font-scale');

  if (lineCountSelect) lineCountSelect.value = String(cfg.lineCount || 3);
  if (line1Select) line1Select.value = (cfg.lines && cfg.lines[0]) || "english";
  if (line2Select) line2Select.value = (cfg.lines && cfg.lines[1]) || "japanese";
  if (line3Select) line3Select.value = (cfg.lines && cfg.lines[2]) || "romaji";
  if (line4Select) line4Select.value = (cfg.lines && cfg.lines[3]) || "kanji";
  if (bigTextSelect) bigTextSelect.value = cfg.bigText || "line1";
  if (fontScaleSelect) fontScaleSelect.value = String(cfg.fontScale || "1");

  updateCustomDisplayModalPreview();
  openModal('modal-custom-display');
}

function updateCustomDisplayModalPreview() {
  const lineCountSelect = document.getElementById('custom-disp-line-count');
  const line1Select = document.getElementById('custom-disp-line1');
  const line2Select = document.getElementById('custom-disp-line2');
  const line3Select = document.getElementById('custom-disp-line3');
  const line4Select = document.getElementById('custom-disp-line4');
  const bigTextSelect = document.getElementById('custom-disp-big-text');
  const fontScaleSelect = document.getElementById('custom-disp-font-scale');
  const previewCard = document.getElementById('custom-disp-preview-card');

  if (!lineCountSelect || !previewCard) return;

  const count = parseInt(lineCountSelect.value, 10) || 3;

  // Show/Hide line select groups based on count
  const g1 = document.getElementById('custom-disp-group-line1');
  const g2 = document.getElementById('custom-disp-group-line2');
  const g3 = document.getElementById('custom-disp-group-line3');
  const g4 = document.getElementById('custom-disp-group-line4');

  if (g1) g1.style.display = count >= 1 ? 'block' : 'none';
  if (g2) g2.style.display = count >= 2 ? 'block' : 'none';
  if (g3) g3.style.display = count >= 3 ? 'block' : 'none';
  if (g4) g4.style.display = count >= 4 ? 'block' : 'none';

  const fontScale = (fontScaleSelect && fontScaleSelect.value) ? fontScaleSelect.value : "1";
  previewCard.style.setProperty('--custom-font-scale', fontScale);

  const previewCfg = {
    lineCount: count,
    lines: [
      line1Select ? line1Select.value : "english",
      line2Select ? line2Select.value : "japanese",
      line3Select ? line3Select.value : "romaji",
      line4Select ? line4Select.value : "kanji"
    ],
    bigText: bigTextSelect ? bigTextSelect.value : "line1",
    fontScale: fontScale
  };

  const sampleWord = {
    japanese: "けんきゅうしゃ",
    english: "researcher, scholar",
    romaji: "Kenkyuusha",
    kanji: "研究者"
  };

  previewCard.innerHTML = "";
  renderCustomWordLines(previewCard, sampleWord, previewCfg);
}

function saveCustomDisplaySettings() {
  const lineCountSelect = document.getElementById('custom-disp-line-count');
  const line1Select = document.getElementById('custom-disp-line1');
  const line2Select = document.getElementById('custom-disp-line2');
  const line3Select = document.getElementById('custom-disp-line3');
  const line4Select = document.getElementById('custom-disp-line4');
  const bigTextSelect = document.getElementById('custom-disp-big-text');
  const fontScaleSelect = document.getElementById('custom-disp-font-scale');

  const count = parseInt(lineCountSelect.value, 10) || 3;
  const cfg = {
    lineCount: count,
    lines: [
      line1Select ? line1Select.value : "english",
      line2Select ? line2Select.value : "japanese",
      line3Select ? line3Select.value : "romaji",
      line4Select ? line4Select.value : "kanji"
    ],
    bigText: bigTextSelect ? bigTextSelect.value : "line1",
    fontScale: (fontScaleSelect && fontScaleSelect.value) ? fontScaleSelect.value : "1"
  };

  currentSettings.customDisplayConfig = cfg;
  currentSettings.displayMode = 'custom';

  const selectDisplay = document.getElementById('select-display-mode');
  if (selectDisplay) {
    selectDisplay.value = 'custom';
  }

  updateCustomDisplayGearButtonVisibility();
  saveSettings();
  renderCards();
  closeActiveModal();
  showToast("Custom Display Mode applied.", "success");
}


// Open WaniKani links in new tabs for all kanjis in the word currently being edited
function openEditWordKanjiLinks() {
  const kanjiInput = document.getElementById('edit-word-kanji');
  const jpInput = document.getElementById('edit-word-japanese');
  const kanjiVal = (kanjiInput ? kanjiInput.value.trim() : "");
  const fallbackVal = (jpInput ? jpInput.value.trim() : "");
  const textToScan = kanjiVal || fallbackVal;

  if (!textToScan) {
    if (typeof showToast === 'function') {
      showToast("No kanji available to open.", "warning");
    }
    return;
  }

  // Extract kanjis in appearance order, excluding repetition mark 々
  const matches = textToScan.match(/[一-鿿㐀-䶿豈-﫿]/g);
  const uniqueKanjis = matches ? Array.from(new Set(matches)) : [];

  if (uniqueKanjis.length === 0) {
    if (typeof showToast === 'function') {
      showToast("No kanji found in this word.", "info");
    }
    return;
  }

  uniqueKanjis.forEach(k => {
    window.open(`https://www.wanikani.com/kanji/${k}`, '_blank');
  });

  if (typeof showToast === 'function') {
    showToast(`Opened ${uniqueKanjis.length} WaniKani kanji link${uniqueKanjis.length > 1 ? 's' : ''}: ${uniqueKanjis.join(', ')}`, "success");
  }
}

function openWordEditModal(lesson, index) {
  let targetWord = null;
  let sourceLesson = lesson;
  let sourceIndex = index;
  const db = getActiveDb();
  
  if (lesson === 'Similar Words') {
    const groupIdx = index.groupIdx;
    const wordIdx = index.wordIdx;
    const group = currentSettings.similarWordGroups[groupIdx];
    if (group) {
      targetWord = group.words[wordIdx];
      sourceLesson = 'Similar Words';
      sourceIndex = JSON.stringify({ groupIdx, wordIdx });
    }
  } else {
    const activeWords = getActiveWords();
    targetWord = activeWords[index];
    if (!targetWord) return;
    
    const listKey = getActiveLessonKey();
    if (db[listKey] && db[listKey].includes(targetWord)) {
      sourceLesson = listKey;
      sourceIndex = db[listKey].indexOf(targetWord);
    } else {
      for (const key in db) {
        const idx = db[key].findIndex(w => w.japanese === targetWord.japanese && w.english === targetWord.english);
        if (idx >= 0) {
          sourceLesson = key;
          sourceIndex = idx;
          break;
        }
      }
    }
  }
  
  if (!targetWord) return;
  
  const modal = document.getElementById('modal-edit-word');
  modal.setAttribute('data-source-lesson', sourceLesson);
  modal.setAttribute('data-source-index', String(sourceIndex));
  modal.setAttribute('data-order-mode', isInOriginalOrder() ? 'original' : 'custom');
  modal.setAttribute('data-orig-japanese', targetWord.japanese);
  modal.setAttribute('data-orig-english', targetWord.english);
  
  document.getElementById('edit-word-japanese').value = targetWord.japanese;
  document.getElementById('edit-word-romaji').value = targetWord.romaji;
  document.getElementById('edit-word-english').value = targetWord.english;
  document.getElementById('edit-word-kanji').value = targetWord.kanji || "";
  
  const tagsInput = document.getElementById('edit-word-tags');
  if (tagsInput) {
    tagsInput.value = (Array.isArray(targetWord.tags) && targetWord.tags.length > 0) ? targetWord.tags.join(', ') : "";
  }

  resetSyncWordSearchUI();
  
  openModal('modal-edit-word');
  setTimeout(() => {
    const jpInput = document.getElementById('edit-word-japanese');
    if (jpInput) {
      jpInput.focus();
      jpInput.select();
    }
  }, 100);
}

function saveWordEditChanges() {
  const modal = document.getElementById('modal-edit-word');
  const origJp = modal.getAttribute('data-orig-japanese');
  const origEng = modal.getAttribute('data-orig-english');
  const orderMode = modal.getAttribute('data-order-mode') || (isInOriginalOrder() ? 'original' : 'custom');
  
  const newJp = document.getElementById('edit-word-japanese').value.trim();
  const newRomaji = document.getElementById('edit-word-romaji').value.trim();
  const newEng = document.getElementById('edit-word-english').value.trim();
  const newKanji = document.getElementById('edit-word-kanji').value.trim();
  const tagsInput = document.getElementById('edit-word-tags');
  const newTags = tagsInput ? tagsInput.value.split(',').map(t => t.trim()).filter(t => t.length > 0) : [];
  
  if (!newJp || !newRomaji || !newEng) {
    showToast("Japanese, Romaji, and English fields must be filled.", "danger");
    return;
  }

  const updateWordsInList = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach(w => {
      if (w && w.japanese === origJp && w.english === origEng) {
        w.japanese = newJp;
        w.romaji = newRomaji;
        w.english = newEng;
        w.kanji = newKanji;
        w.tags = [...newTags];
      }
    });
  };

  // Update matching word across BOTH Custom Order (currentWordsDb) and Original Order (currentOriginalWordsDb)
  const db = getActiveDb();
  for (const key in db) {
    updateWordsInList(db[key]);
  }
  if (typeof currentOriginalWordsDb === 'object' && currentOriginalWordsDb) {
    for (const key in currentOriginalWordsDb) {
      updateWordsInList(currentOriginalWordsDb[key]);
    }
  }

  // Update in Similar Words groups
  if (currentSettings.similarWordGroups) {
    currentSettings.similarWordGroups.forEach(group => {
      updateWordsInList(group.words);
    });
  }

  // Update flag counts key if changed
  const oldKey = `${origJp}::${origEng}`;
  const newKey = `${newJp}::${newEng}`;
  if (currentSettings.flagCounts && currentSettings.flagCounts[oldKey] !== undefined) {
    currentSettings.flagCounts[newKey] = currentSettings.flagCounts[oldKey];
    delete currentSettings.flagCounts[oldKey];
  }
  
  saveWords();
  saveSettings();
  populateTagFilterDropdown();
  
  closeActiveModal();
  renderCards();
  showToast("Saved word changes.", "success");
}

let syncWordResults = [];
let activeSyncWordIndex = -1;

function resetSyncWordSearchUI(keepContainerVisible = false) {
  syncWordResults = [];
  activeSyncWordIndex = -1;
  const container = document.getElementById('edit-sync-word-container');
  const input = document.getElementById('edit-sync-word-search');
  const dropdown = document.getElementById('edit-sync-word-dropdown');
  if (input) input.value = "";
  if (dropdown) {
    dropdown.innerHTML = "";
    dropdown.classList.add('hidden');
  }
  if (container && !keepContainerVisible) {
    container.classList.add('hidden');
  }
}

function findSyncWordMatches(rawQuery) {
  const trimmedVal = String(rawQuery || "").trim();
  const query = trimmedVal.toLowerCase();
  if (!query) return [];

  const currentL = currentSettings.currentLesson;
  const currentLHard = currentL + " - Hard";
  const searchableEntries = getSearchableVocabEntries();

  const group1 = []; // current category
  const group2 = []; // exact match
  const group3 = []; // partial match
  const seenKeys = new Set();

  for (const entry of searchableEntries) {
    const isCurrentCat = (entry.lessonKey === currentL || entry.lessonKey === currentLHard);
    entry.words.forEach(w => {
      if (!w) return;
      const engLower = (w.english || "").toLowerCase();
      const romajiLower = (w.romaji || "").toLowerCase();
      const jpLower = (w.japanese || "").toLowerCase();
      const kanjiLower = (w.kanji || "").toLowerCase();

      if (engLower.includes(query) || romajiLower.includes(query) || jpLower.includes(query) || kanjiLower.includes(query)) {
        const dedupKey = `${(w.japanese || '').trim()}::${(w.english || '').trim()}::${(w.romaji || '').trim()}::${(w.kanji || '').trim()}`;
        if (seenKeys.has(dedupKey)) return;
        seenKeys.add(dedupKey);

        const isExact = (engLower === query || romajiLower === query || jpLower === query || kanjiLower === query);
        const item = {
          word: w,
          lessonKey: entry.lessonKey,
          lessonBase: entry.lessonBase,
          orderMode: entry.orderMode
        };
        if (isCurrentCat) {
          group1.push(item);
        } else if (isExact) {
          group2.push(item);
        } else {
          group3.push(item);
        }
      }
    });
  }

  return [...group1, ...group2, ...group3].slice(0, 25);
}

function applySyncWordSelection(syncWord) {
  if (!syncWord) return;
  const jpInput = document.getElementById('edit-word-japanese');
  const engInput = document.getElementById('edit-word-english');
  const romajiInput = document.getElementById('edit-word-romaji');
  const kanjiInput = document.getElementById('edit-word-kanji');

  if (jpInput) jpInput.value = syncWord.japanese || "";
  if (engInput) engInput.value = syncWord.english || "";
  if (romajiInput) romajiInput.value = syncWord.romaji || "";
  if (kanjiInput) kanjiInput.value = syncWord.kanji || "";

  resetSyncWordSearchUI(false);
  if (jpInput) {
    jpInput.focus();
  }
  showToast(`Synced all 4 fields from "${syncWord.japanese}".`, "info");
}

function initSyncWordInEditModal() {
  const btnSyncWord = document.getElementById('btn-sync-word');
  const container = document.getElementById('edit-sync-word-container');
  const searchInput = document.getElementById('edit-sync-word-search');
  const dropdown = document.getElementById('edit-sync-word-dropdown');
  if (!btnSyncWord || !container || !searchInput || !dropdown) return;

  const updateSyncHighlight = () => {
    const rows = dropdown.querySelectorAll('.search-result-row');
    rows.forEach((row, idx) => {
      if (idx === activeSyncWordIndex) {
        row.classList.add('selected');
        if (typeof row.scrollIntoView === 'function') {
          row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } else {
        row.classList.remove('selected');
      }
    });
  };

  btnSyncWord.addEventListener('click', () => {
    const isHidden = container.classList.contains('hidden');
    if (isHidden) {
      resetSyncWordSearchUI(true);
      container.classList.remove('hidden');
      searchInput.focus();
      searchInput.select();
    } else {
      resetSyncWordSearchUI(false);
    }
  });

  searchInput.addEventListener('input', (e) => {
    const rawVal = e.target.value;
    activeSyncWordIndex = -1;
    dropdown.innerHTML = "";

    if (!rawVal.trim()) {
      syncWordResults = [];
      dropdown.classList.add('hidden');
      return;
    }

    syncWordResults = findSyncWordMatches(rawVal);
    dropdown.classList.remove('hidden');

    if (syncWordResults.length === 0) {
      dropdown.innerHTML = '<div class="search-no-results">No matches found.</div>';
      return;
    }

    syncWordResults.forEach((res) => {
      const row = document.createElement('div');
      row.className = 'search-result-row';
      const isHardWord = res.lessonKey.endsWith(" - Hard");
      const categoryBadge = (res.orderMode === 'original') ? "Original" : (isHardWord ? "Hard" : "Normal");
      const displayJp = (res.word.kanji && res.word.kanji.trim() && res.word.kanji !== res.word.japanese)
        ? `${res.word.kanji} <small style="font-size:0.85em; opacity:0.75;">(${res.word.japanese})</small>`
        : res.word.japanese;

      row.innerHTML = `
        <div class="search-result-meta">
          <span>${cleanCategoryNameForUI(res.lessonBase)}</span>
          <span>${categoryBadge}</span>
        </div>
        <div class="search-result-text">
          <span class="jp">${displayJp}</span>
          <span>${escapeHtml(res.word.english || '')}</span>
          <span class="romaji">${escapeHtml(res.word.romaji || '')}</span>
        </div>
      `;

      row.addEventListener('click', () => {
        applySyncWordSelection(res.word);
      });

      dropdown.appendChild(row);
    });
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (syncWordResults.length === 0) return;
      activeSyncWordIndex++;
      if (activeSyncWordIndex >= syncWordResults.length) {
        activeSyncWordIndex = syncWordResults.length - 1;
      }
      updateSyncHighlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (syncWordResults.length === 0) return;
      activeSyncWordIndex--;
      if (activeSyncWordIndex < 0) {
        activeSyncWordIndex = -1;
      }
      updateSyncHighlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (syncWordResults.length === 0) return;
      const targetIdx = (activeSyncWordIndex >= 0 && activeSyncWordIndex < syncWordResults.length) ? activeSyncWordIndex : 0;
      applySyncWordSelection(syncWordResults[targetIdx].word);
    } else if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      resetSyncWordSearchUI(false);
      const jpInput = document.getElementById('edit-word-japanese');
      if (jpInput) jpInput.focus();
    }
  });
}

// ==========================================================================
// POINTS & COMPARISON NOTES SYSTEM
// ==========================================================================

let parsedPointsCache = null;

function cleanWordForMatching(str) {
  if (!str) return "";
  return str
    .replace(/\[.*?\]/g, "")      // ASCII square brackets
    .replace(/［.*?］/g, "")      // Full-width square brackets
    .replace(/\(.*?\)/g, "")      // ASCII parentheses
    .replace(/（.*?）/g, "")      // Full-width parentheses
    .replace(/[~〜\-・,.\/\\:;!?]/g, " ") // Special symbols to spaces
    .replace(/\s+/g, " ")         // Collapse spaces
    .trim()
    .toLowerCase();
}

function parsePointsData(rawText) {
  if (!rawText) return [];
  const lines = rawText.split('\n');
  const blocks = [];
  let currentBlock = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === 'var allPoints = `' || trimmed === '`') continue;

    // Check if top-level header (no leading whitespace)
    const isTopLevel = trimmed && !line.startsWith(' ') && !line.startsWith('\t');
    if (isTopLevel) {
      if (currentBlock) {
        blocks.push(currentBlock);
      }
      const headerTitle = trimmed.replace(/:+$/, '').trim();
      const keywords = headerTitle.split(/\s+vs\s+/i).map(k => cleanWordForMatching(k)).filter(Boolean);
      currentBlock = {
        rawHeader: headerTitle,
        keywords: keywords,
        rawLines: []
      };
    } else if (currentBlock) {
      currentBlock.rawLines.push(line);
    }
  }

  if (currentBlock) {
    blocks.push(currentBlock);
  }

  function getIndent(line) {
    const m = line.match(/^([ \t]+)/);
    if (!m) return 0;
    return m[1].replace(/\t/g, '    ').length;
  }

  function isSubheaderLine(line, minIndent, maxIndent, keywords) {
    const trimmed = line.trim();
    if (!trimmed) return false;
    
    // Multi-level indentation hierarchy (e.g. Mawari, Temae, Shibaraku, or multi-level vs blocks)
    if (maxIndent > minIndent && getIndent(line) === minIndent) {
      return true;
    }

    const withoutColon = trimmed.replace(/:+$/, '').trim();
    const cleaned = cleanWordForMatching(withoutColon);
    if (keywords && keywords.includes(cleaned)) return true;
    if (trimmed.endsWith(':') && withoutColon.length <= 50 && !trimmed.includes('"') && !trimmed.includes('”') && !/[.!?]$/.test(withoutColon)) {
      return true;
    }
    return false;
  }

  return blocks.map(block => {
    const rawLines = block.rawLines;
    const nonEmptyLines = rawLines.filter(l => l.trim().length > 0);
    const indents = nonEmptyLines.map(l => getIndent(l));
    const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
    const maxIndent = indents.length > 0 ? Math.max(...indents) : 0;

    const sections = [];
    let currentSection = null;

    let hasSubHeaders = false;
    for (const line of rawLines) {
      if (isSubheaderLine(line, minIndent, maxIndent, block.keywords)) {
        hasSubHeaders = true;
        break;
      }
    }

    if (hasSubHeaders) {
      for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i];
        const trimmed = line.trim();

        if (isSubheaderLine(line, minIndent, maxIndent, block.keywords)) {
          if (currentSection) {
            while (currentSection.lines.length > 0 && currentSection.lines[currentSection.lines.length - 1] === "") {
              currentSection.lines.pop();
            }
            sections.push(currentSection);
          }
          currentSection = {
            title: trimmed.replace(/:+$/, '').trim(),
            lines: []
          };
        } else if (currentSection) {
          if (!trimmed) {
            // Preserve empty line between paragraphs (collapsed to max 1)
            if (currentSection.lines.length > 0 && currentSection.lines[currentSection.lines.length - 1] !== "") {
              currentSection.lines.push("");
            }
          } else {
            currentSection.lines.push(trimmed);
          }
        }
      }
      if (currentSection) {
        while (currentSection.lines.length > 0 && currentSection.lines[currentSection.lines.length - 1] === "") {
          currentSection.lines.pop();
        }
        sections.push(currentSection);
      }
    } else {
      const linesWithBlanks = [];
      for (const line of rawLines) {
        const trimmed = line.trim();
        if (!trimmed) {
          if (linesWithBlanks.length > 0 && linesWithBlanks[linesWithBlanks.length - 1] !== "") {
            linesWithBlanks.push("");
          }
        } else {
          linesWithBlanks.push(trimmed);
        }
      }
      while (linesWithBlanks.length > 0 && linesWithBlanks[linesWithBlanks.length - 1] === "") {
        linesWithBlanks.pop();
      }
      sections.push({
        title: block.rawHeader,
        lines: linesWithBlanks
      });
    }

    return {
      rawHeader: block.rawHeader,
      keywords: block.keywords,
      sections: sections
    };
  });
}

function getParsedPoints() {
  if (parsedPointsCache) return parsedPointsCache;
  if (typeof allPoints !== 'undefined' && allPoints) {
    parsedPointsCache = parsePointsData(allPoints);
  } else {
    parsedPointsCache = [];
  }
  return parsedPointsCache;
}

function getPointsForWord(word) {
  if (!word || !word.romaji) return null;
  const blocks = getParsedPoints();
  if (!blocks || blocks.length === 0) return null;

  // Treat comma-separated romaji entries as separate candidates
  const romajiParts = String(word.romaji)
    .split(/[,，、]+/)
    .map(part => cleanWordForMatching(part))
    .filter(Boolean);
  if (romajiParts.length === 0) return null;

  const fullCleanRomaji = cleanWordForMatching(word.romaji);
  const fullCleanRomajiNorm = fullCleanRomaji.replace(/du/g, 'zu');

  const matchedBlocks = [];
  for (const block of blocks) {
    const allowWholeHeaderMatch = Boolean(block.rawHeader && block.rawHeader.includes(','));
    let isMatch = false;
    for (const keyword of block.keywords) {
      const keywordNorm = keyword.replace(/du/g, 'zu');
      if (allowWholeHeaderMatch && (fullCleanRomaji === keyword || fullCleanRomajiNorm === keywordNorm)) {
        isMatch = true;
        break;
      }
      for (const part of romajiParts) {
        const partNorm = part.replace(/du/g, 'zu');
        if (part === keyword || partNorm === keywordNorm) {
          isMatch = true;
          break;
        }
      }
      if (isMatch) break;
    }
    if (isMatch) {
      matchedBlocks.push(block);
    }
  }
  return matchedBlocks.length > 0 ? matchedBlocks : null;
}

function openPointsInfoModal(pointsData, word) {
  if (!pointsData) return;
  const blocks = Array.isArray(pointsData) ? pointsData : [pointsData];
  if (blocks.length === 0) return;
  
  const titleEl = document.getElementById('points-info-title');
  const bodyEl = document.getElementById('points-info-body');
  if (!titleEl || !bodyEl) return;

  stopSpeech();

  if (blocks.length === 1) {
    titleEl.textContent = blocks[0].rawHeader || "Word Notes & Comparison";
  } else {
    titleEl.textContent = (word && word.romaji ? word.romaji : "Word") + " - Notes & Comparisons";
  }
  bodyEl.innerHTML = "";

  const container = document.createElement('div');
  container.className = 'points-content-wrapper';

  blocks.forEach((block, bIdx) => {
    if (bIdx > 0) {
      const blockHr = document.createElement('hr');
      blockHr.className = 'points-block-divider';
      container.appendChild(blockHr);
    }

    const blockWrapper = document.createElement('div');
    blockWrapper.className = 'points-block-container';

    if (blocks.length > 1) {
      const blockTitle = document.createElement('h3');
      blockTitle.className = 'points-block-title';
      blockTitle.textContent = block.rawHeader;
      blockWrapper.appendChild(blockTitle);
    }

    block.sections.forEach((sec, sIdx) => {
      if (sIdx > 0) {
        const hr = document.createElement('hr');
        hr.className = 'points-divider';
        blockWrapper.appendChild(hr);
      }

      const secBox = document.createElement('div');
      secBox.className = 'points-section-box';

      const showSecTitle = block.sections.length > 1 || sec.title.toLowerCase() !== (block.rawHeader || "").toLowerCase();
      if (showSecTitle) {
        const h4 = document.createElement('h4');
        h4.className = 'points-section-title';
        h4.textContent = sec.title;
        secBox.appendChild(h4);
      }

      if (sec.lines && sec.lines.length > 0) {
        // Group consecutive non-empty lines, separating groups with an empty spacer
        const groups = [];
        let currentGroup = [];
        sec.lines.forEach(lineText => {
          if (lineText.trim() === "") {
            if (currentGroup.length > 0) {
              groups.push(currentGroup);
              currentGroup = [];
            }
          } else {
            currentGroup.push(lineText);
          }
        });
        if (currentGroup.length > 0) {
          groups.push(currentGroup);
        }

        groups.forEach((group, gIdx) => {
          if (gIdx > 0) {
            const spacer = document.createElement('div');
            spacer.className = 'points-lines-spacer';
            secBox.appendChild(spacer);
          }
          const ul = document.createElement('ul');
          ul.className = 'points-lines-list';
          group.forEach(lineText => {
            const li = document.createElement('li');
            li.textContent = lineText;
            ul.appendChild(li);
          });
          secBox.appendChild(ul);
        });
      }

      blockWrapper.appendChild(secBox);
    });

    container.appendChild(blockWrapper);
  });

  bodyEl.appendChild(container);
  openModal('modal-points-info');
}


function getAutoGroup1Words() {
  const allWords = getShowAllWords();
  const meaningMap = new Map();
  
  allWords.forEach(w => {
    if (!w.english) return;
    const meanings = w.english.split(',').map(m => m.trim().toLowerCase()).filter(m => m.length > 0);
    const uniqueMeanings = [...new Set(meanings)];
    uniqueMeanings.forEach(m => {
      if (!meaningMap.has(m)) {
        meaningMap.set(m, []);
      }
      meaningMap.get(m).push(w);
    });
  });
  
  const matchedWordKeys = new Set();
  const matchedWords = [];
  
  for (const [meaning, list] of meaningMap.entries()) {
    if (list.length >= 2) {
      list.forEach(w => {
        const key = `${w.japanese.trim()}|${w.english.trim()}|${w.romaji.trim()}`;
        if (!matchedWordKeys.has(key)) {
          matchedWordKeys.add(key);
          matchedWords.push(w);
        }
      });
    }
  }
  return matchedWords;
}

function getAutoGroup2Words() {
  const allWords = getShowAllWords();
  const romajiMap = new Map();
  
  allWords.forEach(w => {
    if (!w.romaji) return;
    const r = w.romaji.trim().toLowerCase();
    if (r.length === 0) return;
    if (!romajiMap.has(r)) {
      romajiMap.set(r, []);
    }
    romajiMap.get(r).push(w);
  });
  
  const matchedWordKeys = new Set();
  const matchedWords = [];
  
  for (const [romaji, list] of romajiMap.entries()) {
    if (list.length >= 2) {
      list.forEach(w => {
        const key = `${w.japanese.trim()}|${w.english.trim()}|${w.romaji.trim()}`;
        if (!matchedWordKeys.has(key)) {
          matchedWordKeys.add(key);
          matchedWords.push(w);
        }
      });
    }
  }
  return matchedWords;
}

function renderSimilarWordsGroups() {
  const container = document.getElementById('vocab-grid');
  if (!container) return;
  
  container.className = "vocab-grid similar-groups-container";
  container.innerHTML = "";

  // 1. Create New Group button
  const actionBar = document.createElement('div');
  actionBar.className = "similar-action-bar";
  actionBar.innerHTML = `
    <button id="btn-create-similar-group" class="btn btn-primary">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      Create New Group
    </button>
  `;
  container.appendChild(actionBar);
  
  document.getElementById('btn-create-similar-group').addEventListener('click', createSimilarWordGroup);

  // 2. Render Auto Group 1
  const group1Words = getAutoGroup1Words();
  const g1Block = document.createElement('div');
  g1Block.className = "similar-group-box auto-generated-group";
  
  const g1Header = document.createElement('div');
  g1Header.className = "similar-group-header";
  g1Header.innerHTML = `
    <h3>Group 1 - Common English Meaning <span style="font-size: 0.75rem; font-weight: normal; color: var(--text-secondary); background: var(--border-color); padding: 0.2rem 0.5rem; border-radius: 4px; margin-left: 0.5rem; display: inline-block;">Read Only</span></h3>
  `;
  g1Block.appendChild(g1Header);
  
  const g1CardsContainer = document.createElement('div');
  g1CardsContainer.className = "similar-group-cards";
  if (group1Words.length === 0) {
    const p = document.createElement('p');
    p.className = "group-empty-placeholder";
    p.textContent = "No words share English meanings.";
    g1CardsContainer.appendChild(p);
  } else {
    group1Words.forEach(w => {
      const card = document.createElement('div');
      card.className = "similar-word-card read-only-word-card";
      
      const copiedCats = getCopiedCategoriesList(w);
      if (copiedCats.length > 0) {
        card.setAttribute('title', `Copied to:\n` + copiedCats.map(c => `• ${cleanCategoryNameForUI(c)}`).join('\n'));
        card.classList.add("atleast-one-category");
      }
      if (belongsToAnyCustomCategory(w)) {
        card.classList.add('atleast-one-category');
      }
      
      card.addEventListener('click', () => {
        speakText(cleanJapaneseSpeakText(w.japanese), 'ja');
      });
      
      card.innerHTML = `
        <div class="card-jp text-japanese">${w.japanese}</div>
        <div class="card-romaji">${w.romaji}</div>
        <div class="card-eng">${w.english}</div>
      `;
      renderWordKanjiInfo(card, w);
      renderWordCategoryTags(card, w);
      g1CardsContainer.appendChild(card);
    });
  }
  g1Block.appendChild(g1CardsContainer);
  container.appendChild(g1Block);

  // 3. Render Auto Group 2
  const group2Words = getAutoGroup2Words();
  const g2Block = document.createElement('div');
  g2Block.className = "similar-group-box auto-generated-group";
  
  const g2Header = document.createElement('div');
  g2Header.className = "similar-group-header";
  g2Header.innerHTML = `
    <h3>Group 2 - Same Romanji <span style="font-size: 0.75rem; font-weight: normal; color: var(--text-secondary); background: var(--border-color); padding: 0.2rem 0.5rem; border-radius: 4px; margin-left: 0.5rem; display: inline-block;">Read Only</span></h3>
  `;
  g2Block.appendChild(g2Header);
  
  const g2CardsContainer = document.createElement('div');
  g2CardsContainer.className = "similar-group-cards";
  if (group2Words.length === 0) {
    const p = document.createElement('p');
    p.className = "group-empty-placeholder";
    p.textContent = "No words share exactly the same Romanji.";
    g2CardsContainer.appendChild(p);
  } else {
    group2Words.forEach(w => {
      const card = document.createElement('div');
      card.className = "similar-word-card read-only-word-card";
      
      const copiedCats = getCopiedCategoriesList(w);
      if (copiedCats.length > 0) {
        card.setAttribute('title', `Copied to:\n` + copiedCats.map(c => `• ${cleanCategoryNameForUI(c)}`).join('\n'));
        card.classList.add('atleast-one-category');
      }
      if (belongsToAnyCustomCategory(w)) {
        card.classList.add('atleast-one-category');
      }
      
      card.addEventListener('click', () => {
        speakText(cleanJapaneseSpeakText(w.japanese), 'ja');
      });
      
      card.innerHTML = `
        <div class="card-jp text-japanese">${w.japanese}</div>
        <div class="card-romaji">${w.romaji}</div>
        <div class="card-eng">${w.english}</div>
      `;
      renderWordKanjiInfo(card, w);
      renderWordCategoryTags(card, w);
      g2CardsContainer.appendChild(card);
    });
  }
  g2Block.appendChild(g2CardsContainer);
  container.appendChild(g2Block);

  // 4. Render User Groups (from Group 3 onward)
  const groups = currentSettings.similarWordGroups || [];
  groups.forEach((group, gIdx) => {
    const groupBlock = document.createElement('div');
    groupBlock.className = "similar-group-box";
    groupBlock.setAttribute('data-group-index', gIdx);
    
    // Drag & Drop Zone for User Groups
    groupBlock.addEventListener('dragover', (e) => {
      e.preventDefault();
      groupBlock.classList.add('drag-over');
    });
    
    groupBlock.addEventListener('dragleave', () => {
      groupBlock.classList.remove('drag-over');
    });
    
    groupBlock.addEventListener('drop', (e) => {
      e.preventDefault();
      groupBlock.classList.remove('drag-over');
      const dataStr = e.dataTransfer.getData('text/plain');
      if (dataStr) {
        try {
          const dragData = JSON.parse(dataStr);
          const fromGroupIdx = dragData.groupIdx;
          const fromWordIdx = dragData.wordIdx;
          
          if (fromGroupIdx !== undefined && fromWordIdx !== undefined) {
            if (fromGroupIdx === gIdx) return;
            
            const word = currentSettings.similarWordGroups[fromGroupIdx].words[fromWordIdx];
            currentSettings.similarWordGroups[fromGroupIdx].words.splice(fromWordIdx, 1);
            currentSettings.similarWordGroups[gIdx].words.push(word);
            
            saveSettings();
            renderCards();
          }
        } catch(err) {
          console.error("Drop error", err);
        }
      }
    });

    // Group Header (Starts at Group 3)
    const header = document.createElement('div');
    header.className = "similar-group-header";
    header.innerHTML = `
      <h3>Group ${gIdx + 3}</h3>
      <button class="btn-delete-group btn btn-danger btn-small" title="Delete Group">&times;</button>
    `;
    
    header.querySelector('.btn-delete-group').addEventListener('click', () => {
      if (confirm(`Are you sure you want to delete Group ${gIdx + 3}?`)) {
        currentSettings.similarWordGroups.splice(gIdx, 1);
        saveSettings();
        renderCards();
      }
    });
    
    groupBlock.appendChild(header);

    // Group Cards Container
    const cardsContainer = document.createElement('div');
    cardsContainer.className = "similar-group-cards";
    
    if (group.words.length === 0) {
      const p = document.createElement('p');
      p.className = "group-empty-placeholder";
      p.textContent = "Drag words here or select words and press 'S' to add.";
      cardsContainer.appendChild(p);
    } else {
      group.words.forEach((w, wIdx) => {
        const card = document.createElement('div');
        card.className = "similar-word-card";
        card.setAttribute('draggable', 'true');
        
        const copiedCats = getCopiedCategoriesList(w);
        if (copiedCats.length > 0) {
          card.setAttribute('title', `Copied to:\n` + copiedCats.map(c => `• ${cleanCategoryNameForUI(c)}`).join('\n'));
          card.classList.add('atleast-one-category');
        }
        if (belongsToAnyCustomCategory(w)) {
          card.classList.add('atleast-one-category');
        }
        
        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', JSON.stringify({
            groupIdx: gIdx,
            wordIdx: wIdx
          }));
          card.classList.add('dragging');
        });
        
        card.addEventListener('dragend', () => {
          card.classList.remove('dragging');
        });

        card.addEventListener('click', () => {
          speakText(cleanJapaneseSpeakText(w.japanese), 'ja');
        });

      card.innerHTML = `
        <div class="card-jp text-japanese">${w.japanese}</div>
        <div class="card-romaji">${w.romaji}</div>
        <div class="card-eng">${w.english}</div>
        <button class="btn-card-edit atleast-one-category" title="Edit Word" style="top: 4px; right: 24px; opacity: 1;">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        </button>
        <button class="btn-remove-from-group" title="Remove Word">&times;</button>
      `;
      renderWordKanjiInfo(card, w);
      renderWordCategoryTags(card, w);
        
        card.querySelector('.btn-card-edit').addEventListener('click', (e) => {
          e.stopPropagation();
          openWordEditModal('Similar Words', { groupIdx: gIdx, wordIdx: wIdx });
        });

        card.querySelector('.btn-remove-from-group').addEventListener('click', (e) => {
          e.stopPropagation();
          group.words.splice(wIdx, 1);
          saveSettings();
          renderCards();
        });
        
        cardsContainer.appendChild(card);
      });
    }
    
    groupBlock.appendChild(cardsContainer);
    container.appendChild(groupBlock);
  });
}

function getSameMeaningWords() {
  if (sameMeaningWordsCache) {
    return sameMeaningWordsCache;
  }
  const allWords = getShowAllWords();
  
  const meaningMap = new Map();
  const origMeaningMap = new Map();

  allWords.forEach(w => {
    if (!w.english) return;
    const parts = w.english.split(',').map(m => m.trim()).filter(m => m.length > 0);
    parts.forEach(p => {
      const sanitized = p.toLowerCase().replace(/[^a-z0-9\-]/g, '');
      if (sanitized.length > 0) {
        if (!meaningMap.has(sanitized)) {
          meaningMap.set(sanitized, []);
          origMeaningMap.set(sanitized, p);
        }
        meaningMap.get(sanitized).push(w);
      }
    });
  });

  const validSanitizedKeys = [];
  for (const [sanitized, wordsList] of meaningMap.entries()) {
    if (wordsList.length > 1) {
      validSanitizedKeys.push(sanitized);
    }
  }

  validSanitizedKeys.sort((a, b) => {
    const origA = origMeaningMap.get(a);
    const origB = origMeaningMap.get(b);
    return origA.localeCompare(origB, undefined, { sensitivity: 'base' });
  });

  const resultWords = [];
  validSanitizedKeys.forEach(sanitized => {
    const wordsList = meaningMap.get(sanitized);
    wordsList.forEach(w => {
      resultWords.push(w);
    });
  });

  sameMeaningWordsCache = resultWords;
  sameMeaningWordsKeysCache = new Set(resultWords.map(w => `${w.japanese.trim()}::${w.english.trim()}`));
  return resultWords;
}

function getSameRomajiWords() {
  if (sameRomajiWordsCache) {
    return sameRomajiWordsCache;
  }
  const allWords = getShowAllWords();
  
  const romajiMap = new Map();
  const origRomajiMap = new Map();

  allWords.forEach(w => {
    if (!w.romaji) return;
    const r = w.romaji.trim();
    const sanitized = r.toLowerCase().replace(/[^a-z0-9\-]/g, '');
    if (sanitized.length > 0) {
      if (!romajiMap.has(sanitized)) {
        romajiMap.set(sanitized, []);
        origRomajiMap.set(sanitized, r);
      }
      romajiMap.get(sanitized).push(w);
    }
  });

  const validSanitizedKeys = [];
  for (const [sanitized, wordsList] of romajiMap.entries()) {
    if (wordsList.length > 1) {
      validSanitizedKeys.push(sanitized);
    }
  }

  validSanitizedKeys.sort((a, b) => {
    const origA = origRomajiMap.get(a);
    const origB = origRomajiMap.get(b);
    return origA.localeCompare(origB, undefined, { sensitivity: 'base' });
  });

  const resultWords = [];
  validSanitizedKeys.forEach(sanitized => {
    const wordsList = romajiMap.get(sanitized);
    wordsList.forEach(w => {
      resultWords.push(w);
    });
  });

  sameRomajiWordsCache = resultWords;
  sameRomajiWordsKeysCache = new Set(resultWords.map(w => `${w.japanese.trim()}::${w.english.trim()}`));
  return resultWords;
}

function createSimilarWordGroup() {
  if (!currentSettings.similarWordGroups) currentSettings.similarWordGroups = [];
  currentSettings.similarWordGroups.push({
    words: []
  });
  saveSettings();
  renderCards();
  showToast("Created similar word group.", "success");
}

let wordsToCopy = [];
let categorySelectorMode = 'copy'; // 'copy' or 'move'
let availableDestinationCategories = [];
let selectorPickerMode = 'categories'; // 'categories' or 'groups'
let selectorScopeGroup = 'Others';

function getSelectorGroupOptions() {
  return [...getPriorityOrder(), 'Others'];
}

function updateCategorySelectorModalChrome() {
  const scopeLabel = document.getElementById('cat-sel-scope-label');
  const lblSearch = document.getElementById('lbl-cat-sel-search');
  const lblDest = document.getElementById('lbl-select-copy-dest');
  const searchInput = document.getElementById('input-cat-sel-search');
  const btnConfirm = document.getElementById('btn-confirm-copy');

  if (selectorPickerMode === 'groups') {
    if (scopeLabel) scopeLabel.textContent = 'Select Group';
    if (lblSearch) lblSearch.textContent = 'Search Group';
    if (lblDest) lblDest.textContent = 'Database Groups';
    if (searchInput) searchInput.placeholder = 'Search group (e.g. N5 Lessons, Genki)...';
    if (btnConfirm) btnConfirm.textContent = 'Select Group';
  } else {
    if (scopeLabel) scopeLabel.textContent = `${selectorScopeGroup} Categories`;
    if (lblSearch) lblSearch.textContent = 'Search Category';
    if (lblDest) lblDest.textContent = 'Destination Category';
    if (searchInput) searchInput.placeholder = "Search (e.g. 'jit', 'jit w')...";
    if (btnConfirm) btnConfirm.textContent = (categorySelectorMode === 'move') ? 'Move Words' : 'Copy Words';
  }
}

function populateDestinationListForScopeGroup(groupName) {
  const currentL = currentSettings.currentLesson;
  selectorScopeGroup = groupName || 'Others';
  selectorPickerMode = 'categories';

  if (selectorScopeGroup === 'Others') {
    availableDestinationCategories = getOthersDatabaseCategories().filter(c => c !== currentL);
  } else {
    availableDestinationCategories = getOrderedCategoriesForSpecificGroup(selectorScopeGroup).filter(c => c !== currentL);
  }

  const searchInput = document.getElementById('input-cat-sel-search');
  if (searchInput) searchInput.value = '';
  updateCategorySelectorModalChrome();
  renderDestinationCategoryOptions('');
}

function toggleCategorySelectorBackToGroups() {
  if (selectorPickerMode === 'categories') {
    selectorPickerMode = 'groups';
    const searchInput = document.getElementById('input-cat-sel-search');
    if (searchInput) searchInput.value = '';
    updateCategorySelectorModalChrome();
    renderDestinationCategoryOptions('');
    if (searchInput) {
      setTimeout(() => { searchInput.focus(); searchInput.select(); }, 50);
    }
  } else {
    populateDestinationListForScopeGroup(selectorScopeGroup || 'Others');
    const searchInput = document.getElementById('input-cat-sel-search');
    if (searchInput) {
      setTimeout(() => { searchInput.focus(); searchInput.select(); }, 50);
    }
  }
}

function openCategorySelectorModal(customWordsList = null, mode = 'copy') {
  categorySelectorMode = mode;
  if (customWordsList && Array.isArray(customWordsList)) {
    wordsToCopy = customWordsList;
  } else {
    const words = getActiveWords();
    if (currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
      wordsToCopy = currentSettings.selectedWordIndices.map(idx => words[idx]).filter(Boolean);
    } else if (currentSettings.focusedWordIndex >= 0 && currentSettings.focusedWordIndex < words.length) {
      wordsToCopy = [words[currentSettings.focusedWordIndex]];
    } else {
      wordsToCopy = [];
    }
  }

  if (wordsToCopy.length === 0) {
    showToast(`Please select words to ${mode === 'move' ? 'move' : 'copy'} first.`, "info");
    return;
  }
  
  const selectDest = document.getElementById('select-copy-destination');
  if (!selectDest) return;
  selectDest.innerHTML = "";

  const titleEl = document.getElementById('cat-sel-title');
  if (titleEl) {
    titleEl.textContent = (mode === 'move') ? 'Move Words to Category' : 'Copy Words to Category';
  }

  // Default: show picklist for categories present in "Others" database
  populateDestinationListForScopeGroup('Others');
  
  openModal('modal-category-selector');
  setTimeout(() => {
    const input = document.getElementById('input-cat-sel-search');
    if (input) {
      input.focus();
      input.select();
    } else {
      const dropdown = document.getElementById('select-copy-destination');
      if (dropdown) dropdown.focus();
    }
  }, 100);
}

function categoryMatchesSearch(categoryName, query) {
  if (!query || !query.trim()) return true;

  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const fullLabel = cleanCategoryNameForUI(categoryName);
  const candidateStrings = [fullLabel, categoryName];

  function matchWords(wordsArr) {
    function findMatch(tokenIdx, wordStartIdx) {
      if (tokenIdx >= tokens.length) return true;
      const token = tokens[tokenIdx];
      for (let wIdx = wordStartIdx; wIdx < wordsArr.length; wIdx++) {
        const w = wordsArr[wIdx];
        let matches = w.startsWith(token);
        if (!matches) {
          const wNum = w.replace(/^0+/, '');
          const tNum = token.replace(/^0+/, '');
          if (wNum && tNum && wNum.startsWith(tNum)) {
            matches = true;
          }
        }
        if (matches) {
          if (findMatch(tokenIdx + 1, wIdx + 1)) {
            return true;
          }
        }
      }
      return false;
    }
    return findMatch(0, 0);
  }

  for (const str of candidateStrings) {
    if (!str) continue;
    const words = str.toLowerCase().split(/[\s\-_/()[\].,:;+&]+/).filter(Boolean);
    if (matchWords(words)) {
      return true;
    }
  }

  return false;
}

function renderDestinationCategoryOptions(query = "") {
  const selectDest = document.getElementById('select-copy-destination');
  const btnConfirm = document.getElementById('btn-confirm-copy');
  if (!selectDest) return;

  const sourceList = (selectorPickerMode === 'groups') ? getSelectorGroupOptions() : availableDestinationCategories;
  const filtered = sourceList.filter(item => categoryMatchesSearch(item, query));
  selectDest.innerHTML = "";

  if (filtered.length > 0) {
    filtered.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item;
      const label = (selectorPickerMode === 'groups') ? item : cleanCategoryNameForUI(item);
      opt.textContent = label;
      selectDest.appendChild(opt);
    });

    const lastDest = currentSettings.lastDestCategory;
    if (selectorPickerMode === 'categories' && !query.trim() && lastDest && filtered.includes(lastDest)) {
      selectDest.value = lastDest;
    } else if (selectorPickerMode === 'groups' && !query.trim() && selectorScopeGroup && filtered.includes(selectorScopeGroup)) {
      selectDest.value = selectorScopeGroup;
    } else {
      selectDest.selectedIndex = 0;
      if (selectDest.options.length > 0) {
        selectDest.value = selectDest.options[0].value;
      }
    }
    if (btnConfirm) btnConfirm.disabled = false;
  } else {
    const opt = document.createElement('option');
    opt.value = "";
    opt.disabled = true;
    opt.textContent = selectorPickerMode === 'groups' ? "-- No matching groups --" : "-- No matching categories --";
    selectDest.appendChild(opt);
    if (btnConfirm) btnConfirm.disabled = true;
  }
}

function executeCategoryWordCopy() {
  const selectDest = document.getElementById('select-copy-destination');
  if (!selectDest) return;

  if (selectorPickerMode === 'groups') {
    const pickedGroup = selectDest.value;
    if (!pickedGroup) {
      showToast("Please select a group.", "warning");
      return;
    }
    populateDestinationListForScopeGroup(pickedGroup);
    const searchInput = document.getElementById('input-cat-sel-search');
    if (searchInput) {
      setTimeout(() => { searchInput.focus(); searchInput.select(); }, 50);
    }
    return;
  }
  
  const destCategory = selectDest.value;
  if (!destCategory) {
    showToast("Please select a destination category.", "warning");
    return;
  }
  currentSettings.lastDestCategory = destCategory;
  saveSettings();
  if (wordsToCopy.length === 0) return;
  
  // Always copy the Normal version of the word (never the Hard version)
  const targetKey = destCategory;
  const db = getActiveDb();
  
  if (!db[targetKey]) db[targetKey] = [];
  
  let copiedCount = 0;
  // Copy words (clone objects to prevent reference conflicts, ensuring no duplicates)
  wordsToCopy.forEach(w => {
    if (!w) return;
    const isDuplicate = db[targetKey].some(destWord => 
      destWord.japanese.trim() === w.japanese.trim() && 
      destWord.english.trim() === w.english.trim()
    );
    if (!isDuplicate) {
      db[targetKey].push({
        japanese: w.japanese,
        english: w.english,
        romaji: w.romaji,
        kanji: w.kanji || "",
        tags: Array.isArray(w.tags) ? [...w.tags] : []
      });
      copiedCount++;
    }
  });

  // If in 'move' mode, remove words from active source list (Original Order or Custom Order Normal+Hard)
  let removedCount = 0;
  if (categorySelectorMode === 'move') {
    const currentLesson = currentSettings.currentLesson;
    if (isInOriginalOrder()) {
      if (Array.isArray(currentOriginalWordsDb[currentLesson])) {
        const initialLen = currentOriginalWordsDb[currentLesson].length;
        currentOriginalWordsDb[currentLesson] = currentOriginalWordsDb[currentLesson].filter(w => {
          return !wordsToCopy.some(movedW =>
            movedW && w &&
            movedW.japanese.trim() === w.japanese.trim() &&
            movedW.english.trim() === w.english.trim()
          );
        });
        removedCount += (initialLen - currentOriginalWordsDb[currentLesson].length);
      }
    } else {
      const normalKey = currentLesson;
      const hardKey = currentLesson + " - Hard";
      [normalKey, hardKey].forEach(k => {
        if (Array.isArray(db[k])) {
          const initialLen = db[k].length;
          db[k] = db[k].filter(w => {
            return !wordsToCopy.some(movedW => 
              movedW && w &&
              movedW.japanese.trim() === w.japanese.trim() && 
              movedW.english.trim() === w.english.trim()
            );
          });
          removedCount += (initialLen - db[k].length);
        }
      });
    }
  }
  
  saveWords();
  clearAllStateCaches();
  
  // Clean selections
  currentSettings.selectedWordIndices = [];
  currentSettings.focusedWordIndex = -1;
  saveSettings();
  
  closeActiveModal();
  renderCards();
  if (categorySelectorMode === 'move') {
    showToast(`Moved ${wordsToCopy.length} words to ${cleanCategoryNameForUI(destCategory)} (Normal)`, 'success');
  } else {
    if (copiedCount > 0) {
      showToast(`Copied ${copiedCount} words to ${cleanCategoryNameForUI(destCategory)} (Normal)`, 'success');
    } else {
      showToast(`All words already exist in ${cleanCategoryNameForUI(destCategory)}.`, 'info');
    }
  }
}

function openSimilarGroupSelectorModal(customWordsList = null) {
  if (customWordsList && Array.isArray(customWordsList)) {
    wordsToCopy = customWordsList;
  } else {
    const words = getActiveWords();
    wordsToCopy = currentSettings.selectedWordIndices.map(idx => words[idx]);
  }

  if (wordsToCopy.length === 0) {
    showToast("Please select words to copy first.", "info");
    return;
  }
  
  const groups = currentSettings.similarWordGroups || [];
  if (groups.length === 0) {
    createSimilarWordGroup();
  }
  
  const selectDest = document.getElementById('select-similar-group-dest');
  if (!selectDest) return;
  
  selectDest.innerHTML = "";
  currentSettings.similarWordGroups.forEach((g, gIdx) => {
    const opt = document.createElement('option');
    opt.value = gIdx;
    opt.textContent = `Group ${gIdx + 3}`;
    selectDest.appendChild(opt);
  });

  // Automatically select the last group
  if (currentSettings.similarWordGroups.length > 0) {
    selectDest.value = currentSettings.similarWordGroups.length - 1;
  }
  
  openModal('modal-group-selector');
  setTimeout(() => {
    selectDest.focus();
  }, 100);
}

function executeSimilarGroupWordCopy() {
  const selectDest = document.getElementById('select-similar-group-dest');
  if (!selectDest) return;
  
  const targetGroupIdx = parseInt(selectDest.value, 10);
  if (wordsToCopy.length === 0) return;
  
  const targetGroup = currentSettings.similarWordGroups[targetGroupIdx];
  let copiedCount = 0;
  if (targetGroup) {
    wordsToCopy.forEach(w => {
      const isDuplicate = (targetGroup.words || []).some(destWord => 
        destWord.japanese.trim() === w.japanese.trim() && 
        destWord.english.trim() === w.english.trim()
      );
      if (!isDuplicate) {
        targetGroup.words.push({
          japanese: w.japanese,
          english: w.english,
          romaji: w.romaji,
          kanji: w.kanji || ""
        });
        copiedCount++;
      }
    });
    
    saveSettings();
  }
  
  currentSettings.selectedWordIndices = [];
  currentSettings.focusedWordIndex = -1;
  saveSettings();
  
  closeActiveModal();
  renderCards();
  if (copiedCount > 0) {
    showToast(`Copied ${copiedCount} words to Group ${targetGroupIdx + 3}`, 'success');
  } else {
    showToast(`All words already exist in Group ${targetGroupIdx + 3}.`, 'info');
  }
}

let activeCategoryJumpIndex = -1;
let categoryJumpMatches = [];

function getAllAppCategories() {
  const cats = [];
  const added = new Set();

  for (const key in currentWordsDb) {
    if (key === "Search Results" || key === "Search Results - Hard") continue;
    const baseKey = key.endsWith(" - Hard") ? key.replace(" - Hard", "") : key;
    if (!added.has(baseKey)) {
      added.add(baseKey);
      cats.push({
        name: baseKey,
        group: determineGroupForCategory(baseKey)
      });
    }
  }

  if (currentSettings.customCategories) {
    currentSettings.customCategories.forEach(cat => {
      if (!added.has(cat)) {
        added.add(cat);
        cats.push({
          name: cat,
          group: determineGroupForCategory(cat)
        });
      }
    });
  }

  cats.sort((a, b) => {
    const rankA = getCategoryTypeRank(a.name, a.group);
    const rankB = getCategoryTypeRank(b.name, b.group);
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    const cleanA = cleanCategoryNameForUI(a.name);
    const cleanB = cleanCategoryNameForUI(b.name);
    return cleanA.localeCompare(cleanB, undefined, { numeric: true, sensitivity: 'base' });
  });
  return cats;
}

function getCategoryTypeRank(catName, groupName) {
  const clean = cleanCategoryNameForUI(catName).toLowerCase();
  const raw = (catName || "").toLowerCase();
  const group = (groupName || "").toLowerCase();

  if (clean.startsWith("lesson ") || raw.startsWith("lesson ") || group.includes("lessons")) return 1;
  if (clean.startsWith("extra ") || raw.startsWith("extra ") || group.includes("extra")) return 2;
  if (clean.startsWith("genki ") || raw.startsWith("genki ") || group.includes("genki")) return 3;
  return 4;
}

function getCategoryNumbers(item) {
  const numbers = new Set();
  const cleanName = cleanCategoryNameForUI(item.name);
  const rawName = item.name;
  
  const regexClean = /(\d+)/g;
  let m;
  while ((m = regexClean.exec(cleanName)) !== null) {
    numbers.add(parseInt(m[1], 10));
  }
  
  const mRaw = rawName.match(/^(Lesson|Extra|Genki)\s+(\d+)/i);
  if (mRaw) {
    numbers.add(parseInt(mRaw[2], 10));
  }

  return Array.from(numbers);
}

function initCategoryJump() {
  const jumpInput = document.getElementById('category-jump-input');
  const jumpResults = document.getElementById('category-jump-results');
  if (!jumpInput || !jumpResults) return;

  jumpInput.addEventListener('input', () => {
    const rawQuery = jumpInput.value.trim();
    const query = rawQuery.toLowerCase();
    const allCats = getAllAppCategories();
    activeCategoryJumpIndex = -1;

    if (query.length > 0) {
      const isNumericOnly = /^\d+$/.test(query);
      const prefixNumberMatch = query.match(/^([a-z]+)\s*(\d+)$/i);

      if (isNumericOnly) {
        const targetNum = parseInt(query, 10);
        categoryJumpMatches = allCats.filter(c => {
          const nums = getCategoryNumbers(c);
          return nums.includes(targetNum);
        });
      } else if (prefixNumberMatch) {
        const prefix = prefixNumberMatch[1];
        const targetNum = parseInt(prefixNumberMatch[2], 10);
        categoryJumpMatches = allCats.filter(c => {
          const clean = cleanCategoryNameForUI(c.name).toLowerCase();
          const raw = c.name.toLowerCase();
          const group = (c.group || "").toLowerCase();
          const prefixMatches = clean.includes(prefix) || raw.includes(prefix) || group.includes(prefix);
          if (!prefixMatches) return false;
          const nums = getCategoryNumbers(c);
          return nums.includes(targetNum);
        });
      } else {
        categoryJumpMatches = allCats.filter(c => {
          const cleanName = cleanCategoryNameForUI(c.name).toLowerCase();
          const rawName = c.name.toLowerCase();
          const groupName = (c.group || "").toLowerCase();
          return cleanName.includes(query) || rawName.includes(query) || groupName.includes(query);
        });
      }

      categoryJumpMatches.sort((a, b) => {
        const rankA = getCategoryTypeRank(a.name, a.group);
        const rankB = getCategoryTypeRank(b.name, b.group);
        if (rankA !== rankB) {
          return rankA - rankB;
        }
        const cleanA = cleanCategoryNameForUI(a.name);
        const cleanB = cleanCategoryNameForUI(b.name);
        return cleanA.localeCompare(cleanB, undefined, { numeric: true, sensitivity: 'base' });
      });
    } else {
      categoryJumpMatches = allCats;
    }
    
    renderCategoryJumpResults();
  });

  jumpInput.addEventListener('keydown', (e) => {
    const rows = jumpResults.querySelectorAll('.category-jump-row');
    
    if (e.key === 'Escape') {
      e.preventDefault();
      closeActiveModal();
      return;
    }

    if (rows.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeCategoryJumpIndex++;
      if (activeCategoryJumpIndex >= rows.length) {
        activeCategoryJumpIndex = rows.length - 1;
      }
      updateCategoryJumpHighlight(rows);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeCategoryJumpIndex--;
      if (activeCategoryJumpIndex < 0) {
        activeCategoryJumpIndex = -1;
      }
      updateCategoryJumpHighlight(rows);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      let selectedCat = null;
      if (activeCategoryJumpIndex >= 0 && activeCategoryJumpIndex < categoryJumpMatches.length) {
        selectedCat = categoryJumpMatches[activeCategoryJumpIndex];
      } else if (categoryJumpMatches.length > 0) {
        selectedCat = categoryJumpMatches[0];
      }
      if (selectedCat) {
        jumpToCategory(selectedCat.name);
        closeActiveModal();
      }
    }
  });

  function updateCategoryJumpHighlight(rows) {
    rows.forEach((r, idx) => {
      if (idx === activeCategoryJumpIndex) {
        r.classList.add('selected');
        r.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        r.classList.remove('selected');
      }
    });
  }
}

function renderCategoryJumpResults() {
  const jumpResults = document.getElementById('category-jump-results');
  if (!jumpResults) return;
  jumpResults.innerHTML = "";

  if (categoryJumpMatches.length === 0) {
    jumpResults.innerHTML = '<div style="padding: 0.6rem 0.8rem; font-size: 0.9rem; color: var(--text-secondary); text-align: center;">No matches found.</div>';
    return;
  }

  const sliced = categoryJumpMatches.slice(0, 30);
  sliced.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'category-jump-row';
    if (idx === activeCategoryJumpIndex) {
      row.classList.add('selected');
    }
    row.innerHTML = `
      <span>${cleanCategoryNameForUI(item.name)}</span>
      <span class="group-tag">${item.group}</span>
    `;

    row.addEventListener('click', () => {
      jumpToCategory(item.name);
      closeActiveModal();
    });

    jumpResults.appendChild(row);
  });
}

function openCategoryJumpModal() {
  const jumpInput = document.getElementById('category-jump-input');
  if (jumpInput) {
    jumpInput.value = "";
  }
  activeCategoryJumpIndex = -1;
  categoryJumpMatches = getAllAppCategories();
  renderCategoryJumpResults();
  
  openModal('modal-category-jump');
  setTimeout(() => {
    if (jumpInput) {
      jumpInput.focus();
      jumpInput.select();
    }
  }, 100);
}

function jumpToCategory(categoryName) {
  stopSpeech();

  const targetGroup = determineGroupForCategory(categoryName);
  
  if (targetGroup !== currentSettings.activeDbGroup) {
    currentSettings.activeDbGroup = targetGroup;
    syncSettingsDropdownsFromActiveGroup();
    populateLessonsDropdown();
    populateQuizSetupLessons();
  }

  currentSettings.currentLesson = categoryName;
  syncOrderModeForCategoryNavigation(categoryName, null);
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  
  if (!currentSettings.lastGroupCategories) {
    currentSettings.lastGroupCategories = {};
  }
  currentSettings.lastGroupCategories[targetGroup] = categoryName;

  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) {
    selectLesson.value = categoryName;
  }

  saveSettings();
  renderCards();
  
  showToast(`Jumped to: ${cleanCategoryNameForUI(categoryName)} (${targetGroup})`, 'info');
}

// --------------------------------------------------------------------------
// GLOBAL SEARCH KEYBOARD NAVIGATION & IMPROVEMENTS
// --------------------------------------------------------------------------

function determineGroupForCategory(lessonKey) {
  const isHardWord = lessonKey.endsWith(" - Hard");
  const baseKey = isHardWord ? lessonKey.replace(" - Hard", "") : lessonKey;

  const assignedGrp = getAssignedCustomGroup(baseKey);
  if (assignedGrp) return assignedGrp;

  if (baseKey.match(/^Lesson\s+(\d+)/i)) {
    const num = parseInt(baseKey.match(/^Lesson\s+(\d+)/i)[1], 10);
    if (num >= 1 && num <= 25) return "N5 Lessons";
    if (num >= 26 && num <= 50) return "N4 Lessons";
    if (num >= 51 && num <= 75) return "N3 Lessons";
    if (num >= 76 && num <= 100) return "N2 Lessons";
    if (num >= 101 && num <= 125) return "N1 Lessons";
  } else if (baseKey.match(/^Extra\s+(\d+)/i)) {
    const num = parseInt(baseKey.match(/^Extra\s+(\d+)/i)[1], 10);
    if (num >= 1 && num <= 25) return "N5 Extra";
    if (num >= 26 && num <= 50) return "N4 Extra";
    if (num >= 51 && num <= 75) return "N3 Extra";
    if (num >= 76 && num <= 100) return "N2 Extra";
    if (num >= 101 && num <= 125) return "N1 Extra";
  } else if (baseKey.match(/^Genki\s+(\d+)/i)) {
    const num = parseInt(baseKey.match(/^Genki\s+(\d+)/i)[1], 10);
    if (num >= 1 && num <= 12) return "N5 Genki";
    if (num >= 13 && num <= 23) return "N4 Genki";
  } else {
    if (baseKey.endsWith(" E5")) return "N5 Extra";
    if (baseKey.endsWith(" E4")) return "N4 Extra";
    if (baseKey.endsWith(" E3")) return "N3 Extra";
    if (baseKey.endsWith(" E2")) return "N2 Extra";
    if (baseKey.endsWith(" E1")) return "N1 Extra";
    return "Others";
  }
  return "Others";
}

let activeSearchResultIndex = -1;

// Gather searchable vocab lists across BOTH Custom Order (currentWordsDb)
// and Original Order (currentOriginalWordsDb), avoiding duplicate rows for
// words already present in Custom Order of the same category.
function getSearchableVocabEntries() {
  const reservedKeys = new Set([
    "Search Results",
    "Search Results - Hard",
    "Show All Words",
    "Same Meaning",
    "Same Romaji",
    "Similar Words",
    "Multi-Category View"
  ]);

  const entries = [];
  const customSeenByBase = new Map();

  for (const lessonKey in currentWordsDb) {
    if (reservedKeys.has(lessonKey) || lessonKey.startsWith("Search Results")) continue;
    const list = currentWordsDb[lessonKey];
    if (!Array.isArray(list) || list.length === 0) continue;

    const lessonBase = lessonKey.endsWith(" - Hard") ? lessonKey.slice(0, -7) : lessonKey;
    if (!customSeenByBase.has(lessonBase)) customSeenByBase.set(lessonBase, new Set());
    const seen = customSeenByBase.get(lessonBase);

    list.forEach(w => {
      if (w) {
        seen.add(`${(w.japanese || '').trim()}::${(w.english || '').trim()}`);
      }
    });

    entries.push({
      lessonKey,
      lessonBase,
      orderMode: 'custom',
      words: list
    });
  }

  for (const lessonKey in currentOriginalWordsDb) {
    if (reservedKeys.has(lessonKey) || lessonKey.startsWith("Search Results") || lessonKey.endsWith(" - Hard")) continue;
    const list = currentOriginalWordsDb[lessonKey];
    if (!Array.isArray(list) || list.length === 0) continue;

    const lessonBase = lessonKey;
    const seenInCustom = customSeenByBase.get(lessonBase);
    const filteredList = seenInCustom
      ? list.filter(w => w && !seenInCustom.has(`${(w.japanese || '').trim()}::${(w.english || '').trim()}`))
      : list;

    if (filteredList.length === 0) continue;

    entries.push({
      lessonKey,
      lessonBase,
      orderMode: 'original',
      words: filteredList
    });
  }

  return entries;
}

function initGlobalSearch() {
  const searchInput = document.getElementById('global-search-input');
  const searchResults = document.getElementById('search-results-dropdown');
  const btnClear = document.getElementById('btn-clear-search');
  if (!searchInput || !searchResults) return;

  searchInput.addEventListener('input', (e) => {
    const rawVal = e.target.value;
    localStorage.setItem('n5_search_term', rawVal);
    const trimmedVal = rawVal.trim();
    const query = trimmedVal.toLowerCase();
    activeSearchResultIndex = -1;
    
    if (trimmedVal.length > 0) {
      if (btnClear) btnClear.classList.remove('hidden');
      searchResults.classList.remove('hidden');
      
      const currentL = currentSettings.currentLesson;
      const currentLHard = currentL + " - Hard";

      const searchableEntries = getSearchableVocabEntries();

      const isSingleKanji = isSingleKanjiSearch(trimmedVal);
      const targetKanji = trimmedVal;
      let results = [];

      if (isSingleKanji) {
        const matches = [];
        const seenInDropdown = new Set();

        for (const entry of searchableEntries) {
          const isCurrentCat = (entry.lessonKey === currentL || entry.lessonKey === currentLHard);

          entry.words.forEach(w => {
            const meta = getWordKanjiMeta(w, targetKanji);
            if (meta.hasTarget) {
              const dupKey = `${(w.japanese || '').trim()}::${(w.english || '').trim()}::${(w.kanji || '').trim()}::${entry.lessonBase}`;
              if (!seenInDropdown.has(dupKey)) {
                seenInDropdown.add(dupKey);
                matches.push({
                  word: w,
                  lessonKey: entry.lessonKey,
                  orderMode: entry.orderMode,
                  isCurrentCat: isCurrentCat,
                  targetKanji: targetKanji,
                  _kanjiMeta: meta
                });
              }
            }
          });
        }

        matches.sort((a, b) => sortWordsByOtherKanjiCount(a, b, targetKanji));
        results = matches;
      } else {
        const group1 = []; // current category
        const group2 = []; // exact match
        const group3 = []; // partial match

        for (const entry of searchableEntries) {
          const isCurrentCat = (entry.lessonKey === currentL || entry.lessonKey === currentLHard);

          entry.words.forEach(w => {
            const engLower = (w.english || "").toLowerCase();
            const romajiLower = (w.romaji || "").toLowerCase();
            const jpLower = (w.japanese || "").toLowerCase();
            const kanjiLower = (w.kanji || "").toLowerCase();

            const engMatch = engLower.includes(query);
            const romajiMatch = romajiLower.includes(query);
            const jpMatch = jpLower.includes(query);
            const kanjiMatch = kanjiLower.includes(query);

            if (engMatch || romajiMatch || jpMatch || kanjiMatch) {
              const isExact = (engLower === query || romajiLower === query || jpLower === query || kanjiLower === query);
              const item = {
                word: w,
                lessonKey: entry.lessonKey,
                orderMode: entry.orderMode
              };
              if (isCurrentCat) {
                group1.push(item);
              } else if (isExact) {
                group2.push(item);
              } else {
                group3.push(item);
              }
            }
          });
        }

        results = [...group1, ...group2, ...group3];
      }
      
      // Render results
      searchResults.innerHTML = "";
      if (results.length === 0) {
        searchResults.innerHTML = isSingleKanji
          ? `<div class="search-no-results">No matches found containing kanji "${targetKanji}".</div>`
          : '<div class="search-no-results">No matches found.</div>';
      } else {
        // Limit to 50 results for single kanji, 20 for general search
        const sliced = results.slice(0, isSingleKanji ? 50 : 20);

        if (isSingleKanji) {
          const hdr = document.createElement('div');
          hdr.className = 'search-dropdown-header';
          hdr.style.cssText = 'padding: 6px 12px; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); border-bottom: 1px solid var(--border-color); background: var(--bg-tertiary); display: flex; justify-content: space-between; align-items: center;';
          hdr.innerHTML = `<span>Kanji: <strong>${targetKanji}</strong> (${results.length} words, sorted by other kanjis)</span><span style="font-size:0.75rem; opacity:0.8;">Press Enter for grid</span>`;
          searchResults.appendChild(hdr);
        }

        sliced.forEach(res => {
          const row = document.createElement('div');
          row.className = 'search-result-row';
          
          // Display Lesson and category
          const isHardWord = res.lessonKey.endsWith(" - Hard");
          const lessonBase = isHardWord ? res.lessonKey.replace(" - Hard", "") : res.lessonKey;
          const categoryName = (res.orderMode === 'original') ? "Original" : (isHardWord ? "Hard" : "Normal");
          
          const metaBadge = (isSingleKanji && res._kanjiMeta)
            ? (res._kanjiMeta.otherCount === 0
                ? `<span class="badge kanji-count-badge" style="background: rgba(34,197,94,0.15); color: #22c55e; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; margin-left: 6px;">Only ${targetKanji}</span>`
                : `<span class="badge kanji-count-badge" style="background: rgba(99,102,241,0.15); color: #6366f1; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; margin-left: 6px;">+${res._kanjiMeta.otherCount} (${res._kanjiMeta.otherKanjis.join('')})</span>`
              )
            : '';

          const displayJp = (res.word.kanji && res.word.kanji.trim() && res.word.kanji !== res.word.japanese)
            ? `${res.word.kanji} <small style="font-size:0.85em; opacity:0.75;">(${res.word.japanese})</small>`
            : res.word.japanese;

          row.innerHTML = `
            <div class="search-result-meta">
              <span>${cleanCategoryNameForUI(lessonBase)}</span>
              <span>${categoryName}</span>
              ${metaBadge}
            </div>
            <div class="search-result-text">
              <span class="jp">${displayJp}</span>
              <span>${res.word.english}</span>
              <span class="romaji">${res.word.romaji}</span>
            </div>
          `;
          
          row.addEventListener('click', () => {
            // Click handler
            stopSpeech();

            // Switch DB Group if it has changed
            const targetGroup = determineGroupForCategory(res.lessonKey);
            if (targetGroup !== currentSettings.activeDbGroup) {
              currentSettings.activeDbGroup = targetGroup;
              syncSettingsDropdownsFromActiveGroup();
              populateLessonsDropdown();
              populateQuizSetupLessons();
            }

            // Switch lesson, order mode, and difficulty
            const targetOrderMode = res.orderMode === 'original' ? 'original' : 'custom';
            currentSettings.currentLesson = lessonBase;
            currentSettings.isHard = (targetOrderMode === 'custom') ? isHardWord : false;
            currentSettings.manualOrderMode = targetOrderMode;
            syncOrderModeForCategoryNavigation(lessonBase, targetOrderMode);
            
            // Update lastGroupCategories for that group
            if (!currentSettings.lastGroupCategories) {
              currentSettings.lastGroupCategories = {};
            }
            currentSettings.lastGroupCategories[targetGroup] = lessonBase;

            // Update dropdown and radios
            const selectLesson = document.getElementById('select-lesson');
            if (selectLesson) selectLesson.value = lessonBase;
            
            const normalRadio = document.getElementById('mode-normal');
            const hardRadio = document.getElementById('mode-hard');
            if (isHardWord) {
              if (hardRadio) hardRadio.checked = true;
            } else {
              if (normalRadio) normalRadio.checked = true;
            }
            
            saveSettings();
            renderCards();
            
            // Find index of matching word in new list
            const activeWords = getActiveWords();
            const idx = activeWords.findIndex(w => w.japanese === res.word.japanese && w.english === res.word.english);
            
            if (idx >= 0) {
              currentSettings.focusedWordIndex = idx;
              currentSettings.selectedWordIndices = [idx];
              saveSettings();
              renderCards();
              
              // Scroll and focus
              setTimeout(() => {
                const card = document.querySelector(`.vocab-card[data-index="${idx}"]`);
                if (card) {
                  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  card.focus();
                }
                speakText(cleanJapaneseSpeakText(res.word.japanese), 'ja');
              }, 100);
            }
            
            // Clear search
            searchInput.value = "";
            localStorage.removeItem('n5_search_term');
            if (btnClear) btnClear.classList.add('hidden');
            searchResults.classList.add('hidden');
          });
          
          searchResults.appendChild(row);
        });
      }
    } else {
      if (btnClear) btnClear.classList.add('hidden');
      searchResults.classList.add('hidden');
      searchResults.innerHTML = "";
    }
  });

  searchInput.addEventListener('keydown', (e) => {
    const rows = searchResults.querySelectorAll('.search-result-row');
    
    if (e.key === 'Escape') {
      e.preventDefault();
      searchInput.value = "";
      localStorage.removeItem('n5_search_term');
      if (btnClear) btnClear.classList.add('hidden');
      searchResults.classList.add('hidden');
      searchResults.innerHTML = "";
      searchInput.blur();
      return;
    }

    if (rows.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeSearchResultIndex++;
      if (activeSearchResultIndex >= rows.length) {
        activeSearchResultIndex = rows.length - 1;
      }
      updateActiveSearchResultHighlight(rows);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeSearchResultIndex--;
      if (activeSearchResultIndex < 0) {
        activeSearchResultIndex = -1;
      }
      updateActiveSearchResultHighlight(rows);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeSearchResultIndex >= 0 && activeSearchResultIndex < rows.length) {
        rows[activeSearchResultIndex].click();
      } else {
        triggerSearchResultsCategory();
      }
    }
  });

  function updateActiveSearchResultHighlight(rows) {
    rows.forEach((r, idx) => {
      if (idx === activeSearchResultIndex) {
        r.classList.add('selected');
        r.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        r.classList.remove('selected');
      }
    });
  }

  if (btnClear) {
    btnClear.addEventListener('click', () => {
      searchInput.value = "";
      localStorage.removeItem('n5_search_term');
      btnClear.classList.add('hidden');
      searchResults.classList.add('hidden');
      searchResults.innerHTML = "";
      searchInput.focus();
    });
  }

  // Hide search results when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-area')) {
      searchResults.classList.add('hidden');
    }
  });

  // Restore saved search query
  const savedSearch = localStorage.getItem('n5_search_term');
  if (savedSearch) {
    searchInput.value = savedSearch;
    // Dispatch input event to trigger search results
    searchInput.dispatchEvent(new Event('input'));
  }
}

function triggerSearchResultsCategory() {
  const searchInput = document.getElementById('global-search-input');
  if (!searchInput) return;
  const rawQuery = searchInput.value.trim();
  if (!rawQuery) return;
  const query = rawQuery.toLowerCase();

  const isSingleKanji = isSingleKanjiSearch(rawQuery);
  const targetKanji = rawQuery;

  const results = [];
  const uniqueKeys = new Set();
  const db = getActiveDb();
  const searchableEntries = getSearchableVocabEntries();

  if (isSingleKanji) {
    const matchedItems = [];
    for (const entry of searchableEntries) {
      entry.words.forEach(w => {
        const meta = getWordKanjiMeta(w, targetKanji);
        if (meta.hasTarget) {
          const dupKey = `${(w.japanese || '').trim()}::${(w.english || '').trim()}::${(w.kanji || '').trim()}`;
          if (!uniqueKeys.has(dupKey)) {
            uniqueKeys.add(dupKey);
            matchedItems.push({
              word: w,
              targetKanji: targetKanji,
              _kanjiMeta: meta
            });
          }
        }
      });
    }

    matchedItems.sort((a, b) => sortWordsByOtherKanjiCount(a, b, targetKanji));
    matchedItems.forEach(item => results.push(item.word));
  } else {
    for (const entry of searchableEntries) {
      entry.words.forEach(w => {
        const engMatch = (w.english || "").toLowerCase().includes(query);
        const romajiMatch = (w.romaji || "").toLowerCase().includes(query);
        const jpMatch = (w.japanese || "").toLowerCase().includes(query);
        const kanjiMatch = (w.kanji || "").toLowerCase().includes(query);
        if (engMatch || romajiMatch || jpMatch || kanjiMatch) {
          const dupKey = `${(w.japanese || '').trim()}::${(w.english || '').trim()}::${(w.romaji || '').trim()}`;
          if (!uniqueKeys.has(dupKey)) {
            uniqueKeys.add(dupKey);
            results.push(w);
          }
        }
      });
    }
  }

  db["Search Results"] = results;
  db["Search Results - Hard"] = results;

  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) {
    let exists = false;
    for (let i = 0; i < selectLesson.options.length; i++) {
      if (selectLesson.options[i].value === "Search Results") {
        exists = true;
        break;
      }
    }
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = "Search Results";
      opt.textContent = isSingleKanji ? `Search: ${targetKanji}` : "Search Results";
      let showAllIdx = -1;
      for (let i = 0; i < selectLesson.options.length; i++) {
        if (selectLesson.options[i].value === "Show All Words") {
          showAllIdx = i;
          break;
        }
      }
      if (showAllIdx >= 0) {
        selectLesson.add(opt, selectLesson.options[showAllIdx]);
      } else {
        selectLesson.appendChild(opt);
      }
    } else {
      for (let i = 0; i < selectLesson.options.length; i++) {
        if (selectLesson.options[i].value === "Search Results") {
          selectLesson.options[i].textContent = isSingleKanji ? `Search: ${targetKanji}` : "Search Results";
          break;
        }
      }
    }
    selectLesson.value = "Search Results";
  }

  const normalRadio = document.getElementById('mode-normal');
  if (normalRadio) normalRadio.checked = true;
  currentSettings.isHard = false;
  currentSettings.currentLesson = "Search Results";
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  saveSettings();
  renderCards();

  const searchResults = document.getElementById('search-results-dropdown');
  if (searchResults) {
    searchResults.classList.add('hidden');
    searchResults.innerHTML = "";
  }
  searchInput.blur();

  if (isSingleKanji) {
    showToast(`Found ${results.length} words containing "${targetKanji}" sorted by other kanjis`, "success");
  }
}

// ==========================================================================
// SYSTEM INITIALIZATION & INPUT EVENT LOOPS
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  // 1. Restore local storage configuration
  loadState();

  // Populate lessons and custom categories dropdown
  populateLessonsDropdown();

  // Set selectors match loaded state
  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) selectLesson.value = currentSettings.currentLesson;
  document.getElementById(currentSettings.isHard ? 'mode-hard' : 'mode-normal').checked = true;
  document.getElementById('select-display-mode').value = currentSettings.displayMode;
  document.getElementById('select-gap').value = currentSettings.readingGap;
  document.getElementById('quiz-mode-select').value = currentSettings.quizMode;
  document.getElementById(currentSettings.quizOrder === 'random' ? 'order-random' : 'order-original').checked = true;

  // Set Light/Dark theme configuration
  const savedTheme = localStorage.getItem('n5_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  // Render Layout UI cards
  syncSettingsDropdownsFromActiveGroup();
  renderCards();
  updateSelectionModeUI();
  updateCustomDisplayGearButtonVisibility();

  // Listen for browser Back/Forward navigation changes
  window.addEventListener('popstate', handleUrlCategoryChange);
  window.addEventListener('hashchange', handleUrlCategoryChange);

  // ================= EVENT DELEGATION LISTENERS =================

  // Category creation click
  const btnAddCategory = document.getElementById('btn-add-category');
  if (btnAddCategory) {
    btnAddCategory.addEventListener('click', createCustomCategory);
  }

  // Reorder Categories listeners
  const btnReorderCategories = document.getElementById('btn-reorder-categories');
  if (btnReorderCategories) {
    btnReorderCategories.addEventListener('click', openReorderCategoriesModal);
  }
  const btnReorderSortAz = document.getElementById('btn-reorder-sort-az');
  if (btnReorderSortAz) {
    btnReorderSortAz.addEventListener('click', sortReorderedCategoriesAZ);
  }
  const btnReorderReset = document.getElementById('btn-reorder-reset-default');
  if (btnReorderReset) {
    btnReorderReset.addEventListener('click', resetReorderedCategoriesDefault);
  }
  const btnSaveReorder = document.getElementById('btn-save-reorder-categories');
  if (btnSaveReorder) {
    btnSaveReorder.addEventListener('click', saveReorderedCategories);
  }
  const reorderFilter = document.getElementById('reorder-cat-filter');
  if (reorderFilter) {
    reorderFilter.addEventListener('input', renderReorderCategoriesList);
  }

  // Multi-Category View listeners
  const btnMultiCategory = document.getElementById('btn-multi-category');
  if (btnMultiCategory) {
    btnMultiCategory.addEventListener('click', openMultiCategoryModal);
  }
  const btnMultiCategoryMobile = document.getElementById('btn-multi-category-mobile');
  if (btnMultiCategoryMobile) {
    btnMultiCategoryMobile.addEventListener('click', openMultiCategoryModal);
  }
  const btnMultiCatSelectAll = document.getElementById('btn-multi-cat-select-all');
  if (btnMultiCatSelectAll) {
    btnMultiCatSelectAll.addEventListener('click', selectAllMultiCategories);
  }
  const btnMultiCatClearAll = document.getElementById('btn-multi-cat-clear-all');
  if (btnMultiCatClearAll) {
    btnMultiCatClearAll.addEventListener('click', clearAllMultiCategories);
  }
  const btnApplyMultiCat = document.getElementById('btn-apply-multi-category');
  if (btnApplyMultiCat) {
    btnApplyMultiCat.addEventListener('click', applyMultiCategorySelection);
  }
  const multiCatSearch = document.getElementById('multi-cat-search');
  if (multiCatSearch) {
    multiCatSearch.addEventListener('input', renderMultiCategoryChecklist);
  }

  // Learned Kanjis Filter listeners
  const btnKanjiFilter = document.getElementById('btn-kanji-vocab-filter');
  if (btnKanjiFilter) {
    btnKanjiFilter.addEventListener('click', openKanjiVocabFilterModal);
  }
  const btnKanjiFilterMobile = document.getElementById('btn-kanji-vocab-filter-mobile');
  if (btnKanjiFilterMobile) {
    btnKanjiFilterMobile.addEventListener('click', openKanjiVocabFilterModal);
  }
  const btnSubmitKanjiFilter = document.getElementById('btn-submit-learned-kanji-filter');
  if (btnSubmitKanjiFilter) {
    btnSubmitKanjiFilter.addEventListener('click', submitLearnedKanjiFilter);
  }
  const inputLearnedKanjis = document.getElementById('input-learned-kanjis');
  if (inputLearnedKanjis) {
    inputLearnedKanjis.addEventListener('input', updateKanjiFilterLivePreview);
    inputLearnedKanjis.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitLearnedKanjiFilter();
      }
    });
  }
  const inputTargetCat = document.getElementById('input-learned-kanji-target-cat');
  if (inputTargetCat) {
    inputTargetCat.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitLearnedKanjiFilter();
      }
    });
  }
  const selectKanjiSource = document.getElementById('select-learned-kanji-source');
  if (selectKanjiSource) {
    selectKanjiSource.addEventListener('change', updateKanjiFilterLivePreview);
  }

  // Kanji Report listeners
  const btnKanjiReport = document.getElementById('btn-kanji-report');
  if (btnKanjiReport) {
    btnKanjiReport.addEventListener('click', openKanjiReportModal);
  }
  const btnKanjiReportMobile = document.getElementById('btn-kanji-report-mobile');
  if (btnKanjiReportMobile) {
    btnKanjiReportMobile.addEventListener('click', openKanjiReportModal);
  }
  const btnSubmitCopyReport = document.getElementById('btn-submit-copy-kanji-report');
  if (btnSubmitCopyReport) {
    btnSubmitCopyReport.addEventListener('click', () => copyKanjiReportToClipboard());
  }
  const btnFilterCopyReport = document.getElementById('btn-kanji-filter-copy-report');
  if (btnFilterCopyReport) {
    btnFilterCopyReport.addEventListener('click', () => copyKanjiReportToClipboard({ sourceFromFilter: true }));
  }
  const inputReportKanjis = document.getElementById('input-kanji-report-kanjis');
  if (inputReportKanjis) {
    inputReportKanjis.addEventListener('input', updateKanjiReportLivePreview);
    inputReportKanjis.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        copyKanjiReportToClipboard();
      }
    });
  }
  const selectReportSource = document.getElementById('select-kanji-report-source');
  if (selectReportSource) {
    selectReportSource.addEventListener('change', updateKanjiReportLivePreview);
  }
  const selectReportSort = document.getElementById('select-kanji-report-sort');
  if (selectReportSort) {
    selectReportSort.addEventListener('change', updateKanjiReportLivePreview);
  }
  const checkReportDedup = document.getElementById('check-kanji-report-dedup');
  if (checkReportDedup) {
    checkReportDedup.addEventListener('change', updateKanjiReportLivePreview);
  }

  // Lesson Bulk Vocabulary Copy & Update (CL & ICL) listeners
  const btnCopyLessonCL = document.getElementById('btn-copy-lesson-cl');
  if (btnCopyLessonCL) {
    btnCopyLessonCL.addEventListener('click', copyCurrentLessonCL);
  }
  const btnCopyLessonCLMobile = document.getElementById('btn-copy-lesson-cl-mobile');
  if (btnCopyLessonCLMobile) {
    btnCopyLessonCLMobile.addEventListener('click', copyCurrentLessonCL);
  }

  const btnImportLessonICL = document.getElementById('btn-import-lesson-icl');
  if (btnImportLessonICL) {
    btnImportLessonICL.addEventListener('click', openImportLessonICLModal);
  }
  const btnImportLessonICLMobile = document.getElementById('btn-import-lesson-icl-mobile');
  if (btnImportLessonICLMobile) {
    btnImportLessonICLMobile.addEventListener('click', openImportLessonICLModal);
  }

  const btnIclLoadCurrent = document.getElementById('btn-icl-load-current');
  if (btnIclLoadCurrent) {
    btnIclLoadCurrent.addEventListener('click', loadCurrentWordsIntoICL);
  }

  const btnSubmitImportICL = document.getElementById('btn-submit-import-lesson-icl');
  if (btnSubmitImportICL) {
    btnSubmitImportICL.addEventListener('click', submitImportLessonICL);
  }

  const inputImportICL = document.getElementById('input-import-lesson-icl');
  if (inputImportICL) {
    inputImportICL.addEventListener('input', updateICLLivePreview);
    inputImportICL.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitImportLessonICL();
      }
    });
  }

  // Number of categories input change listeners (CL & ICL)
  const inputClCount = document.getElementById('input-cl-cat-count');
  if (inputClCount) {
    inputClCount.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1) {
        setClCategoryCount(val);
      }
    });
  }
  const inputClCountMobile = document.getElementById('input-cl-cat-count-mobile');
  if (inputClCountMobile) {
    inputClCountMobile.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1) {
        setClCategoryCount(val);
      }
    });
  }
  const inputClCountModal = document.getElementById('input-cl-cat-count-modal');
  if (inputClCountModal) {
    inputClCountModal.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1) {
        setClCategoryCount(val);
        updateICLLivePreview();
      }
    });
  }

  // Initialize CL category count UI
  syncClCategoryCountUI(getClCategoryCount());

  // Modal actions confirmations
  const btnConfirmCopy = document.getElementById('btn-confirm-copy');
  if (btnConfirmCopy) {
    btnConfirmCopy.addEventListener('click', executeCategoryWordCopy);
  }

  const btnCatSelBack = document.getElementById('btn-cat-sel-back');
  if (btnCatSelBack) {
    btnCatSelBack.addEventListener('click', toggleCategorySelectorBackToGroups);
  }

  const catSelSearchInput = document.getElementById('input-cat-sel-search');
  const catSelDropdown = document.getElementById('select-copy-destination');

  if (catSelSearchInput) {
    catSelSearchInput.addEventListener('input', (e) => {
      renderDestinationCategoryOptions(e.target.value);
    });

    catSelSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (catSelDropdown && catSelDropdown.options.length > 0) {
          const curIdx = catSelDropdown.selectedIndex >= 0 ? catSelDropdown.selectedIndex : 0;
          const opt = catSelDropdown.options[curIdx] || catSelDropdown.options[0];
          if (opt && !opt.disabled) {
            catSelDropdown.selectedIndex = curIdx;
            catSelDropdown.value = opt.value;
            executeCategoryWordCopy();
          }
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (catSelDropdown && catSelDropdown.options.length > 0) {
          const maxIdx = catSelDropdown.options.length - 1;
          const curIdx = catSelDropdown.selectedIndex >= 0 ? catSelDropdown.selectedIndex : 0;
          const nextIdx = Math.min(maxIdx, curIdx + 1);
          if (!catSelDropdown.options[nextIdx].disabled) {
            catSelDropdown.selectedIndex = nextIdx;
            catSelDropdown.value = catSelDropdown.options[nextIdx].value;
          }
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (catSelDropdown && catSelDropdown.options.length > 0) {
          const curIdx = catSelDropdown.selectedIndex >= 0 ? catSelDropdown.selectedIndex : 0;
          const prevIdx = Math.max(0, curIdx - 1);
          if (!catSelDropdown.options[prevIdx].disabled) {
            catSelDropdown.selectedIndex = prevIdx;
            catSelDropdown.value = catSelDropdown.options[prevIdx].value;
          }
        }
      }
    });
  }

  if (catSelDropdown) {
    catSelDropdown.addEventListener('dblclick', () => {
      executeCategoryWordCopy();
    });
    catSelDropdown.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeCategoryWordCopy();
      } else if (e.key === 'ArrowUp' && catSelDropdown.selectedIndex <= 0) {
        if (catSelSearchInput) {
          e.preventDefault();
          catSelSearchInput.focus();
        }
      }
    });
  }
  const btnConfirmAddSimilar = document.getElementById('btn-confirm-add-similar');
  if (btnConfirmAddSimilar) {
    btnConfirmAddSimilar.addEventListener('click', executeSimilarGroupWordCopy);
  }
  const btnSaveWord = document.getElementById('btn-save-word');
  if (btnSaveWord) {
    btnSaveWord.addEventListener('click', saveWordEditChanges);
  }
  initSyncWordInEditModal();

  // Open WaniKani links when clicking on Kanji label in Edit Word Modal
  const labelEditKanji = document.querySelector('label[for="edit-word-kanji"]');
  if (labelEditKanji) {
    labelEditKanji.addEventListener('click', (e) => {
      e.preventDefault();
      openEditWordKanjiLinks();
      const kanjiInput = document.getElementById('edit-word-kanji');
      if (kanjiInput) kanjiInput.focus();
    });
  }

  // Custom Display Mode listeners
  const btnSaveCustomDisp = document.getElementById('btn-save-custom-display');
  if (btnSaveCustomDisp) {
    btnSaveCustomDisp.addEventListener('click', saveCustomDisplaySettings);
  }

  const customDispLineCount = document.getElementById('custom-disp-line-count');
  const customDispLine1 = document.getElementById('custom-disp-line1');
  const customDispLine2 = document.getElementById('custom-disp-line2');
  const customDispLine3 = document.getElementById('custom-disp-line3');
  const customDispLine4 = document.getElementById('custom-disp-line4');
  const customDispBigText = document.getElementById('custom-disp-big-text');
  const customDispFontScale = document.getElementById('custom-disp-font-scale');

  [customDispLineCount, customDispLine1, customDispLine2, customDispLine3, customDispLine4, customDispBigText, customDispFontScale].forEach(el => {
    if (el) {
      el.addEventListener('change', updateCustomDisplayModalPreview);
      el.addEventListener('input', updateCustomDisplayModalPreview);
    }
  });

  const btnCustomDispGear = document.getElementById('btn-custom-disp-gear');
  if (btnCustomDispGear) {
    btnCustomDispGear.addEventListener('click', openCustomDisplayModal);
  }

  // Quiz lessons checkbox multi-select buttons
  const btnQuizSelectAll = document.getElementById('btn-quiz-select-all');
  if (btnQuizSelectAll) {
    btnQuizSelectAll.addEventListener('click', () => {
      document.querySelectorAll('#quiz-lessons-container input[type="checkbox"]').forEach(cb => cb.checked = true);
    });
  }
  const btnQuizSelectNone = document.getElementById('btn-quiz-select-none');
  if (btnQuizSelectNone) {
    btnQuizSelectNone.addEventListener('click', () => {
      document.querySelectorAll('#quiz-lessons-container input[type="checkbox"]').forEach(cb => cb.checked = false);
    });
  }

  let lastQuizCheckbox = null;
  const quizLessonsContainer = document.getElementById('quiz-lessons-container');
  if (quizLessonsContainer) {
    quizLessonsContainer.addEventListener('click', (e) => {
      const target = e.target;
      if (target.type === 'checkbox') {
        const checkboxes = Array.from(quizLessonsContainer.querySelectorAll('input[type="checkbox"]'));
        if (e.shiftKey && lastQuizCheckbox) {
          const start = checkboxes.indexOf(lastQuizCheckbox);
          const end = checkboxes.indexOf(target);
          const checkedState = target.checked;
          if (start !== -1 && end !== -1) {
            const min = Math.min(start, end);
            const max = Math.max(start, end);
            for (let i = min; i <= max; i++) {
              checkboxes[i].checked = checkedState;
            }
          }
        }
        lastQuizCheckbox = target;
      }
    });
  }

  // Selectors changed updates
  if (selectLesson) {
    selectLesson.addEventListener('change', (e) => {
      stopSpeech();
      const val = e.target.value;
      currentSettings.currentLesson = val;
      syncOrderModeForCategoryNavigation(val, null);
      if (val !== 'Multi-Category View') {
        if (currentSettings.multiCategoryConfig) {
          currentSettings.multiCategoryConfig.active = false;
        }
      } else {
        if (currentSettings.multiCategoryConfig) {
          currentSettings.multiCategoryConfig.active = true;
        }
      }
      if (val !== 'Search Results' && val !== 'Search Results - Hard' && val !== 'Multi-Category View') {
        if (!currentSettings.lastGroupCategories) {
          currentSettings.lastGroupCategories = {};
        }
        currentSettings.lastGroupCategories[currentSettings.activeDbGroup] = val;
      }
      currentSettings.focusedWordIndex = -1;
      currentSettings.selectedWordIndices = [];
      saveSettings();
      renderCards();
    });
  }

  document.querySelectorAll('input[name="lesson-type"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      stopSpeech();
      currentSettings.isHard = (e.target.value === 'hard');
      currentSettings.focusedWordIndex = -1;
      currentSettings.selectedWordIndices = [];
      saveSettings();
      renderCards();
    });
  });

  document.getElementById('select-display-mode').addEventListener('change', (e) => {
    stopSpeech();
    currentSettings.displayMode = e.target.value;
    updateCustomDisplayGearButtonVisibility();
    saveSettings();
    renderCards();
    if (e.target.value === 'custom') {
      openCustomDisplayModal();
    }
  });

  document.getElementById('select-gap').addEventListener('change', (e) => {
    currentSettings.readingGap = e.target.value;
    saveSettings();
  });

  // Action Buttons
  document.getElementById('btn-play-all').addEventListener('click', togglePlayAll);
  document.getElementById('btn-quiz').addEventListener('click', openQuizModal);
  document.getElementById('btn-flagged').addEventListener('click', () => openModal('modal-flagged'));
  document.getElementById('btn-help').addEventListener('click', () => openModal('modal-help'));
  
  document.getElementById('btn-import').addEventListener('click', () => openModal('modal-import'));
  document.getElementById('btn-empty-import').addEventListener('click', () => openModal('modal-import'));

  // Category Navigation & Quick L/G/E Buttons
  const btnPrevCat = document.getElementById('btn-nav-prev-cat');
  if (btnPrevCat) {
    btnPrevCat.addEventListener('click', () => navigateLessonCategory('prev'));
  }
  const btnNextCat = document.getElementById('btn-nav-next-cat');
  if (btnNextCat) {
    btnNextCat.addEventListener('click', () => navigateLessonCategory('next'));
  }
  const btnQuickL = document.getElementById('btn-quick-lesson');
  if (btnQuickL) {
    btnQuickL.addEventListener('click', () => {
      if (!hasLessonForCategory(currentSettings.currentLesson)) {
        copySelectedWordsRomajiEnglishToClipboard();
      } else {
        switchCategoryType('L');
      }
    });
  }
  const btnQuickE = document.getElementById('btn-quick-extra');
  if (btnQuickE) {
    btnQuickE.addEventListener('click', () => switchCategoryType('E'));
  }

  // Management controls
  document.getElementById('btn-move-to-hard').addEventListener('click', moveSelectedToHard);
  document.getElementById('btn-move-to-normal').addEventListener('click', moveSelectedToNormal);
  document.getElementById('btn-move-up').addEventListener('click', moveSelectedUp);
  document.getElementById('btn-move-down').addEventListener('click', moveSelectedDown);
  document.getElementById('btn-delete').addEventListener('click', deleteSelected);
  
  const btnCopyTo = document.getElementById('btn-copy-to');
  if (btnCopyTo) {
    btnCopyTo.addEventListener('click', () => openCategorySelectorModal(null, 'copy'));
  }

  const btnMoveToCategory = document.getElementById('btn-move-to-category');
  if (btnMoveToCategory) {
    btnMoveToCategory.addEventListener('click', () => openCategorySelectorModal(null, 'move'));
  }

  const btnAddTagsSelected = document.getElementById('btn-add-tags-selected');
  if (btnAddTagsSelected) {
    btnAddTagsSelected.addEventListener('click', addTagsToSelectedWords);
  }

  const btnRenameCat = document.getElementById('btn-rename-category');
  if (btnRenameCat) {
    btnRenameCat.addEventListener('click', renameCurrentCategory);
  }

  const btnDeleteCat = document.getElementById('btn-delete-category');
  if (btnDeleteCat) {
    btnDeleteCat.addEventListener('click', deleteCurrentCategory);
  }

  const btnRemoveFromOtherCats = document.getElementById('btn-remove-from-other-categories');
  if (btnRemoveFromOtherCats) {
    btnRemoveFromOtherCats.addEventListener('click', removeCurrentCategoryWordsFromOtherCategories);
  }

  const btnRemoveDuplicates = document.getElementById('btn-remove-duplicates');
  if (btnRemoveDuplicates) {
    btnRemoveDuplicates.addEventListener('click', removeDuplicatesInCurrentCategory);
  }

  const selectTagFilter = document.getElementById('select-tag-filter');
  if (selectTagFilter) {
    selectTagFilter.addEventListener('change', (e) => {
      currentSettings.activeTagFilter = e.target.value;
      currentSettings.focusedWordIndex = -1;
      currentSettings.selectedWordIndices = [];
      saveSettings();
      renderCards();
    });
  }

  const btnCopyC = document.getElementById('btn-copy-c-format');
  if (btnCopyC) {
    btnCopyC.addEventListener('click', copyCurrentCategoryToClipboardNewFormat);
  }
  document.getElementById('btn-clipboard').addEventListener('click', copySettingsToClipboard);
  const btnCopyMainConfig = document.getElementById('btn-copy-main-config');
  if (btnCopyMainConfig) {
    btnCopyMainConfig.addEventListener('click', copyMainConfigToClipboard);
  }
  document.getElementById('btn-reset-cache').addEventListener('click', resetCache);

  // Original Order, Make as Original, Create Custom Order, Show Only, Hide Category Words, Priority Order, All Counts listeners
  const btnToggleOrder = document.getElementById('btn-toggle-order');
  if (btnToggleOrder) {
    btnToggleOrder.addEventListener('click', toggleOrderMode);
  }
  const btnMakeOriginal = document.getElementById('btn-make-original');
  if (btnMakeOriginal) {
    btnMakeOriginal.addEventListener('click', openMakeOriginalModal);
  }
  const inputMakeOrigCount = document.getElementById('input-make-original-count');
  if (inputMakeOrigCount) {
    inputMakeOrigCount.addEventListener('input', updateMakeOriginalPreview);
  }
  const btnConfirmMakeOrig = document.getElementById('btn-confirm-make-original');
  if (btnConfirmMakeOrig) {
    btnConfirmMakeOrig.addEventListener('click', confirmMakeOriginalOrder);
  }
  const btnCreateCustomOrder = document.getElementById('btn-create-custom-order');
  if (btnCreateCustomOrder) {
    btnCreateCustomOrder.addEventListener('click', createCustomOrderFromOriginal);
  }
  const btnEditShowOnly = document.getElementById('btn-edit-show-only');
  if (btnEditShowOnly) {
    btnEditShowOnly.addEventListener('click', openOthersShowOnlyModal);
  }
  const btnHideCatWords = document.getElementById('btn-hide-category-words');
  if (btnHideCatWords) {
    btnHideCatWords.addEventListener('click', openHideCategoryWordsModal);
  }
  const btnShowOnlyAll = document.getElementById('btn-show-only-select-all');
  if (btnShowOnlyAll) {
    btnShowOnlyAll.addEventListener('click', (e) => {
      e.preventDefault();
      currentSettings.othersHiddenGroups = [];
      saveSettings();
      renderOthersShowOnlyList();
      renderCards();
    });
  }
  const btnShowOnlyClear = document.getElementById('btn-show-only-clear-all');
  if (btnShowOnlyClear) {
    btnShowOnlyClear.addEventListener('click', (e) => {
      e.preventDefault();
      currentSettings.othersHiddenGroups = [...getPriorityOrder()];
      saveSettings();
      renderOthersShowOnlyList();
      renderCards();
    });
  }
  const btnHideCatAll = document.getElementById('btn-hide-cat-words-select-all');
  if (btnHideCatAll) {
    btnHideCatAll.addEventListener('click', (e) => {
      e.preventDefault();
      currentSettings.hiddenOthersCategories = [...getOthersDatabaseCategories()];
      saveSettings();
      renderHideCategoryWordsList();
      renderCards();
    });
  }
  const btnHideCatClear = document.getElementById('btn-hide-cat-words-clear-all');
  if (btnHideCatClear) {
    btnHideCatClear.addEventListener('click', (e) => {
      e.preventDefault();
      currentSettings.hiddenOthersCategories = [];
      saveSettings();
      renderHideCategoryWordsList();
      renderCards();
    });
  }
  const btnOpenPriorityOrder = document.getElementById('btn-open-priority-order');
  if (btnOpenPriorityOrder) {
    btnOpenPriorityOrder.addEventListener('click', () => {
      const settingsModalEl = document.getElementById('modal-settings');
      if (settingsModalEl) settingsModalEl.classList.add('hidden');
      openPriorityOrderModal();
    });
  }
  const btnPriorityReset = document.getElementById('btn-priority-reset-default');
  if (btnPriorityReset) {
    btnPriorityReset.addEventListener('click', () => {
      priorityOrderWorkingList = [...DEFAULT_PRIORITY_ORDER];
      renderPriorityOrderList();
    });
  }
  const btnSavePriority = document.getElementById('btn-save-priority-order');
  if (btnSavePriority) {
    btnSavePriority.addEventListener('click', savePriorityOrderSettings);
  }
  const btnShowAllCounts = document.getElementById('btn-show-all-counts');
  if (btnShowAllCounts) {
    btnShowAllCounts.addEventListener('click', () => {
      const settingsModalEl = document.getElementById('modal-settings');
      if (settingsModalEl) settingsModalEl.classList.add('hidden');
      openAllCountsModal();
    });
  }

  // Show Kanji Info Checkbox in Settings
  const chkShowKanjiInfo = document.getElementById('chk-show-kanji-info');
  if (chkShowKanjiInfo) {
    chkShowKanjiInfo.checked = Boolean(currentSettings.showKanjiInfo);
    chkShowKanjiInfo.addEventListener('change', (e) => {
      currentSettings.showKanjiInfo = Boolean(e.target.checked);
      try {
        localStorage.setItem('n5_show_kanji_info', currentSettings.showKanjiInfo ? 'true' : 'false');
      } catch (err) {}
      saveSettings();
      renderCards();
      showToast(currentSettings.showKanjiInfo ? "Show Kanji Info: ON" : "Show Kanji Info: OFF", "info");
    });
  }

  // Special Mode Checkbox in Settings
  const chkSpecialMode = document.getElementById('chk-special-mode');
  if (chkSpecialMode) {
    chkSpecialMode.checked = Boolean(currentSettings.specialMode);
    chkSpecialMode.addEventListener('change', (e) => {
      currentSettings.specialMode = Boolean(e.target.checked);
      try {
        localStorage.setItem('n5_special_mode', currentSettings.specialMode ? 'true' : 'false');
      } catch (err) {}
      saveSettings();
      renderCards();
      showToast(currentSettings.specialMode ? "Special Mode: ON" : "Special Mode: OFF", "info");
    });
  }

  // Settings Toggle
  const settingsToggle = document.getElementById('settings-toggle');
  if (settingsToggle) {
    settingsToggle.addEventListener('click', () => {
      const modal = document.getElementById('modal-settings');
      if (modal && modal.classList.contains('hidden')) {
        openModal('modal-settings');
      } else {
        closeActiveModal();
      }
    });
  }

  // Active DB Level & Group selection
  const selectDbLevel = document.getElementById('select-db-level');
  const selectDbGroup = document.getElementById('select-db-group');

  const handleDbSelectionChange = (changedSource) => {
    syncActiveGroupFromSettingsDropdowns(changedSource);
    const targetGroup = currentSettings.activeDbGroup || "N5 Lessons";
    if (currentSettings.multiCategoryConfig) {
      currentSettings.multiCategoryConfig.active = false;
    }
    const availableLessons = getLessonsForActiveGroup();
    if (currentSettings.lastGroupCategories && currentSettings.lastGroupCategories[targetGroup] && availableLessons.includes(currentSettings.lastGroupCategories[targetGroup])) {
      currentSettings.currentLesson = currentSettings.lastGroupCategories[targetGroup];
    } else {
      currentSettings.currentLesson = availableLessons[0] || "Show All Words";
      if (!currentSettings.lastGroupCategories) currentSettings.lastGroupCategories = {};
      currentSettings.lastGroupCategories[targetGroup] = currentSettings.currentLesson;
    }
    syncOrderModeForCategoryNavigation(currentSettings.currentLesson, null);
    saveSettings();
    populateLessonsDropdown();
    renderCards();
    populateQuizSetupLessons();
  };

  if (selectDbLevel) {
    selectDbLevel.addEventListener('change', () => handleDbSelectionChange('level'));
  }
  if (selectDbGroup) {
    selectDbGroup.addEventListener('change', () => {
      handleDbSelectionChange('group');
      closeActiveModal();
    });
  }

  // Settings modal enter/escape close
  const settingsModal = document.getElementById('modal-settings');
  if (settingsModal) {
    settingsModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveModal();
      }
    });
  }

  // Import Modal Ctrl + Enter submit
  const importText = document.getElementById('import-text');
  if (importText) {
    importText.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        const btnSubmit = document.getElementById('btn-submit-import');
        if (btnSubmit) btnSubmit.click();
      }
    });
  }

  // Modals close triggers
  document.getElementById('modal-backdrop').addEventListener('click', closeActiveModal);
  document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', closeActiveModal);
  });

  // Toggle Selection Mode button listener
  document.getElementById('btn-toggle-selection-mode').addEventListener('click', () => {
    currentSettings.isSelectionModeActive = !currentSettings.isSelectionModeActive;
    saveSettings();
    updateSelectionModeUI();
    if (!currentSettings.isSelectionModeActive) {
      if (currentSettings.focusedWordIndex >= 0) {
        currentSettings.selectedWordIndices = [currentSettings.focusedWordIndex];
      } else {
        currentSettings.selectedWordIndices = [];
      }
    }
    renderCards();
  });

  // Quiz Completion buttons listeners
  document.getElementById('btn-quiz-restart').addEventListener('click', restartCurrentQuiz);
  document.getElementById('btn-quiz-toggle-difficulty').addEventListener('click', toggleDifficultyAndQuiz);
  document.getElementById('btn-quiz-next-lesson-normal').addEventListener('click', () => startNextLessonQuiz(false));
  document.getElementById('btn-quiz-next-lesson-hard').addEventListener('click', () => startNextLessonQuiz(true));

  // Click on Quiz Card emulates Enter key behavior
  document.querySelector('.quiz-question-box').addEventListener('click', (e) => {
    if (e.target.closest('#quiz-speak-btn')) return; // ignore click on speak audio button
    
    const activeModalVisible = !document.getElementById('modal-backdrop').classList.contains('hidden');
    if (activeModalVisible) {
      const quizActive = !document.getElementById('modal-quiz').classList.contains('hidden');
      if (quizActive) {
        const isQuizPlaying = !document.getElementById('quiz-active-view').classList.contains('hidden');
        if (isQuizPlaying) {
          const state = quizStates[quizCurrentIndex];
          if (!state.answered) {
            checkQuizAnswer();
          }
        }
      }
    }
  });

  document.querySelector('.quiz-feedback-box').addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('.toast') || e.target.closest('.toast-close')) return;
    
    const activeModalVisible = !document.getElementById('modal-backdrop').classList.contains('hidden');
    if (activeModalVisible) {
      const quizActive = !document.getElementById('modal-quiz').classList.contains('hidden');
      if (quizActive) {
        const isQuizPlaying = !document.getElementById('quiz-active-view').classList.contains('hidden');
        if (isQuizPlaying) {
          const state = quizStates[quizCurrentIndex];
          if (state.answered) {
            nextQuizQuestion();
          }
        }
      }
    }
  });

  // Initialize Global Search popover
  initGlobalSearch();

  // Initialize Category Jump modal
  initCategoryJump();

  // Word Edit Modal keyboard shortcuts (Enter to save, Esc to cancel)
  const editModal = document.getElementById('modal-edit-word');
  if (editModal) {
    editModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        saveWordEditChanges();
      } else if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        closeActiveModal();
      }
    });
  }

  // Copy to Category Modal keyboard shortcuts (Enter to copy, Esc to cancel)
  const copyModal = document.getElementById('modal-category-selector');
  if (copyModal) {
    copyModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        executeCategoryWordCopy();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveModal();
      }
    });
  }

  // Similar Words Group Selector keyboard shortcuts (Enter to copy, Esc to cancel)
  const groupModal = document.getElementById('modal-group-selector');
  if (groupModal) {
    groupModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        executeSimilarGroupWordCopy();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveModal();
      }
    });
  }

  // Custom Display Mode Modal keyboard shortcuts (Enter to save, Esc to cancel)
  const customDispModal = document.getElementById('modal-custom-display');
  if (customDispModal) {
    customDispModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        saveCustomDisplaySettings();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveModal();
      }
    });
  }

  // Theme Toggle Button
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const curTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = curTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('n5_theme', newTheme);
  });

  // Deselect All when clicking outside card/controls
  document.addEventListener('click', (e) => {
    const isModalOpen = !document.getElementById('modal-backdrop').classList.contains('hidden');
    if (isModalOpen) return;

    if (currentSettings.selectedWordIndices.length === 0) return;

    // Do NOT deselect if clicking a word card, controls, buttons, theme switcher, modal dialogs, etc.
    if (e.target.closest('.vocab-card')) return;
    if (e.target.closest('.similar-word-card')) return;
    if (e.target.closest('.management-panel')) return;
    if (e.target.closest('.control-panel')) return;
    if (e.target.closest('.app-header')) return;
    if (e.target.closest('.modal')) return;
    if (e.target.closest('.btn')) return;

    currentSettings.selectedWordIndices = [];
    currentSettings.focusedWordIndex = -1;
    saveSettings();
    renderCards();
    showToast("Cleared selections", "info");
  });

  // Import submits
  document.getElementById('btn-submit-import').addEventListener('click', triggerImport);

  // Quiz interactive elements
  document.getElementById('btn-start-quiz').addEventListener('click', startQuiz);
  document.getElementById('quiz-speak-btn').addEventListener('click', speakCurrentQuizWord);
  const quizAnswerSpeakBtn = document.getElementById('quiz-answer-speak-btn');
  if (quizAnswerSpeakBtn) {
    quizAnswerSpeakBtn.addEventListener('click', speakQuizAnswer);
  }
  const btnQuizReload = document.getElementById('btn-quiz-reload');
  if (btnQuizReload) {
    btnQuizReload.addEventListener('click', restartCurrentQuiz);
  }
  const btnQuizQuickRand = document.getElementById('btn-quiz-quick-random');
  if (btnQuizQuickRand) {
    btnQuizQuickRand.addEventListener('click', () => restartQuizWithOrder('random'));
  }
  const btnQuizQuickOrig = document.getElementById('btn-quiz-quick-original');
  if (btnQuizQuickOrig) {
    btnQuizQuickOrig.addEventListener('click', () => restartQuizWithOrder('original'));
  }
  
  document.getElementById('btn-quiz-reveal').addEventListener('click', checkQuizAnswer);
  document.getElementById('btn-quiz-submit').addEventListener('click', checkQuizAnswer);
  document.getElementById('btn-quiz-prev').addEventListener('click', prevQuizQuestion);
  document.getElementById('btn-quiz-next').addEventListener('click', nextQuizQuestion);
  document.getElementById('btn-quiz-flag').addEventListener('click', flagCurrentQuizWord);
  const btnQuizInfo = document.getElementById('btn-quiz-info');
  if (btnQuizInfo) {
    btnQuizInfo.addEventListener('click', () => {
      if (quizCurrentIndex >= 0 && quizCurrentIndex < quizWords.length) {
        const quizWord = quizWords[quizCurrentIndex];
        const pointsData = getPointsForWord(quizWord);
        if (pointsData && pointsData.length > 0) {
          openPointsInfoModal(pointsData, quizWord);
        }
      }
    });
  }

  // Typing submit event on enter key
  document.getElementById('quiz-typed-answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const state = quizStates[quizCurrentIndex];
      if (!state.answered) {
        checkQuizAnswer();
      } else {
        nextQuizQuestion();
      }
    }
  });

  // ================= GLOBAL KEYBOARD SHORTCUTS =================

  document.addEventListener('keydown', (e) => {
    // Shift + Enter for Quick Category Jump
    if (e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      openCategoryJumpModal();
      return;
    }

    // Ctrl + P toggle category mode
    if (e.ctrlKey && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      currentSettings.showCategoryModeActive = !currentSettings.showCategoryModeActive;
      saveSettings();
      renderCards();
      showToast(currentSettings.showCategoryModeActive ? "Show Category Mode: ON" : "Show Category Mode: OFF", "info");
      return;
    }

    // ESC to close popovers/modals/deselect (handled before standard inputs bypass so it works when inputs are focused)
    if (e.key === 'Escape' || e.key === 'Esc') {
      const pop = document.getElementById('category-hover-context-popover');
      if (pop) {
        e.preventDefault();
        hideCategoryContextPopover();
        return;
      }
      const activeModalVisible = !document.getElementById('modal-backdrop').classList.contains('hidden');
      if (activeModalVisible) {
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        closeActiveModal();
      } else {
        currentSettings.selectedWordIndices = [];
        currentSettings.focusedWordIndex = -1;
        saveSettings();
        renderCards();
      }
      return;
    }

    // If typing in standard inputs, bypass keyboard shortcuts except enter for quiz
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) {
      if (e.target.id === 'quiz-typed-answer') {
        if (e.key !== 'Enter') return;
      } else {
        return;
      }
    }

    // F key press to toggle fullscreen (works in main view and non-input modals/quiz)
    if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      toggleFullscreen();
      return;
    }

    // Ctrl + Z to Undo last single word removal from category
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      undoLastWordRemoval();
      return;
    }

    // Alt + 1-7 for Display Mode selection
    if (e.altKey && e.key >= '1' && e.key <= '7') {
      e.preventDefault();
      const selectDisplayMode = document.getElementById('select-display-mode');
      if (selectDisplayMode) {
        const index = parseInt(e.key, 10) - 1;
        if (index < selectDisplayMode.options.length) {
          selectDisplayMode.selectedIndex = index;
          selectDisplayMode.dispatchEvent(new Event('change'));
          showToast(`Display Mode: ${selectDisplayMode.options[index].text}`, 'info');
        }
      }
      return;
    }

    // Alt + ArrowLeft / ArrowRight / J for Category Navigation History (Chrome style)
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateCategoryHistory(-1);
        return;
      } else if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        navigateCategoryHistory(1);
        return;
      }
    }

    // Shift + Q / U Questions sequence detection
    if (e.shiftKey && (e.key === 'q' || e.key === 'Q')) {
      e.preventDefault();
      shiftQActive = true;
      if (shiftQTimeout) clearTimeout(shiftQTimeout);
      shiftQTimeout = setTimeout(() => {
        shiftQActive = false;
      }, 1000);
      return;
    }
    if (shiftQActive && (e.key === 'u' || e.key === 'U')) {
      e.preventDefault();
      shiftQActive = false;
      if (shiftQTimeout) clearTimeout(shiftQTimeout);
      gotoQuestionsCategory();
      return;
    }

    // Modal is currently visible: limit shortcut overrides
    const modalBackdropVisible = !document.getElementById('modal-backdrop').classList.contains('hidden');
    if (modalBackdropVisible) {
      const quizActive = !document.getElementById('modal-quiz').classList.contains('hidden');
      
      // Inside active quiz
      if (quizActive) {
        const isQuizPlaying = !document.getElementById('quiz-active-view').classList.contains('hidden');
        if (isQuizPlaying) {
          const isCompletionVisible = !document.getElementById('quiz-completion-controls').classList.contains('hidden');
          if (isCompletionVisible) {
            if (e.key === '1') {
              e.preventDefault();
              restartCurrentQuiz();
              return;
            } else if (e.key === '2') {
              e.preventDefault();
              toggleDifficultyAndQuiz();
              return;
            } else if (e.key === '3') {
              e.preventDefault();
              startNextLessonQuiz(false); // Normal
              return;
            } else if (e.key === '4') {
              e.preventDefault();
              startNextLessonQuiz(true); // Hard
              return;
            }
          }

          const isInputFocused = (document.activeElement && document.activeElement.id === 'quiz-typed-answer');

          if (e.key === 'c' || e.key === 'C') {
            if (!isInputFocused && !isCompletionVisible) {
              e.preventDefault();
              openCategorySelectorModal([quizWords[quizCurrentIndex]]);
              return;
            }
          }

          if (e.key === 'r' || e.key === 'R') {
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
            if (!isInputFocused) {
              e.preventDefault();
              restartQuizWithOrder('random');
              return;
            }
          }

          if (e.key === 'o' || e.key === 'O') {
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
            if (!isInputFocused) {
              e.preventDefault();
              restartQuizWithOrder('original');
              return;
            }
          }

          if (e.key === 'i' || e.key === 'I') {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            if (!isInputFocused) {
              e.preventDefault();
              if (quizCurrentIndex >= 0 && quizCurrentIndex < quizWords.length) {
                const quizWord = quizWords[quizCurrentIndex];
                const pointsData = getPointsForWord(quizWord);
                if (pointsData && pointsData.length > 0) {
                  openPointsInfoModal(pointsData, quizWord);
                } else {
                  showToast(`No additional notes found for "${quizWord.japanese}".`, 'info');
                }
              }
              return;
            }
          }

          if (e.key === 'Enter') {
            e.preventDefault();
            const state = quizStates[quizCurrentIndex];
            if (!state.answered) {
              checkQuizAnswer();
            } else {
              nextQuizQuestion();
            }
          } else if (e.key === 'ArrowLeft') {
            if (!isInputFocused) {
              e.preventDefault();
              prevQuizQuestion();
            }
          } else if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'J') {
            if (!isInputFocused) {
              e.preventDefault();
              nextQuizQuestion();
            }
          } else if (e.key === ' ') {
            if (!isInputFocused) {
              e.preventDefault();
              speakText(cleanJapaneseSpeakText(quizWords[quizCurrentIndex].japanese), 'ja');
            }
          }
        } else {
          // Inside quiz SETUP view
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.ctrlKey) {
              toggleQuizHardMode();
            } else {
              startQuiz();
            }
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            navigateQuizMode('next');
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            navigateQuizMode('prev');
          } else if (e.key === 'o' || e.key === 'O') {
            e.preventDefault();
            setQuizOrder('original');
          } else if (e.key === 'r' || e.key === 'R') {
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            setQuizOrder('random');
          }
        }
      }
      return;
    }

    // Ctrl + M to toggle Selection Mode
    if (e.ctrlKey && (e.key === 'm' || e.key === 'M')) {
      e.preventDefault();
      currentSettings.isSelectionModeActive = !currentSettings.isSelectionModeActive;
      saveSettings();
      updateSelectionModeUI();
      showToast(`Selection Mode: ${currentSettings.isSelectionModeActive ? 'ENABLED' : 'DISABLED'}`, 'info');
      if (!currentSettings.isSelectionModeActive) {
        if (currentSettings.focusedWordIndex >= 0) {
          currentSettings.selectedWordIndices = [currentSettings.focusedWordIndex];
        } else {
          currentSettings.selectedWordIndices = [];
        }
        renderCards();
      }
      return;
    }

    // Grid Keyboard Shortcuts (No Modals open)
    // Check Ctrl shortcuts for Lesson Navigation first (Disabled in Selection Mode)
    if (e.ctrlKey) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateLessonCategory('prev');
        return;
      } else if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        navigateLessonCategory('next');
        return;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        toggleQuizHardMode();
        return;
      }
    }

    // Grid Navigation & Number Key Selection
    if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleUpDownArrow('down', e.shiftKey);
        return;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleUpDownArrow('up', e.shiftKey);
        return;
      } else if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        handleLeftRightArrow('right', e.shiftKey);
        return;
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleLeftRightArrow('left', e.shiftKey);
        return;
      } else if (!e.shiftKey && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        selectRowCardByNumber(parseInt(e.key, 10));
        return;
      }
    }

    // Shift + F for Global Search Focus
    if (e.shiftKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      const searchInput = document.getElementById('global-search-input');
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
      return;
    }

    // Shift + I to view Notes / Info for selected word
    if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'i' || e.key === 'I' || e.code === 'KeyI')) {
      e.preventDefault();
      const activeW = getActiveWords();
      let targetW = null;
      if (currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
        const selIdx = currentSettings.selectedWordIndices[0];
        if (selIdx >= 0 && selIdx < activeW.length) {
          targetW = activeW[selIdx];
        }
      }
      if (!targetW && currentSettings.focusedWordIndex >= 0 && currentSettings.focusedWordIndex < activeW.length) {
        targetW = activeW[currentSettings.focusedWordIndex];
      }

      if (targetW) {
        const pointsData = getPointsForWord(targetW);
        if (pointsData && pointsData.length > 0) {
          openPointsInfoModal(pointsData, targetW);
        } else {
          showToast(`No additional notes found for "${targetW.japanese}".`, 'info');
        }
      } else {
        showToast("Please select a word first.", "info");
      }
      return;
    }

    // Shift + 0..9 multi-digit lesson shortcuts
    if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (['Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].includes(e.code)) {
        e.preventDefault();
        const digit = e.code.replace('Digit', '');
        handleShiftDigit(digit);
        return;
      }
    }

    switch(e.key) {
      case ' ':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const words = getActiveWords();
        if (words.length > 0 && currentSettings.focusedWordIndex >= 0) {
          speakText(cleanJapaneseSpeakText(words[currentSettings.focusedWordIndex].japanese), 'ja');
        }
        break;
      case 'Delete':
      case 'Backspace':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        deleteSelected();
        break;
      case 'w':
      case 'W':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const selectLessonEl = document.querySelector('#select-lesson');
        if (selectLessonEl) selectLessonEl.focus();
        break;
      case 'l':
      case 'L':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (currentSettings.isSelectionModeActive && currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
          copySelectedWordsRomajiEnglishToClipboard();
        } else if (!hasLessonForCategory(currentSettings.currentLesson)) {
          copySelectedWordsRomajiEnglishToClipboard();
        } else {
          switchCategoryType('L');
        }
        break;
      case 'e':
      case 'E':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const activeWordsForEdit = getActiveWords();
        let editWordIdx = -1;
        if (currentSettings.focusedWordIndex >= 0 && currentSettings.focusedWordIndex < activeWordsForEdit.length) {
          editWordIdx = currentSettings.focusedWordIndex;
        } else if (currentSettings.selectedWordIndices.length > 0 && currentSettings.selectedWordIndices[0] < activeWordsForEdit.length) {
          editWordIdx = currentSettings.selectedWordIndices[0];
        }

        if (editWordIdx >= 0) {
          openWordEditModal(currentSettings.currentLesson, editWordIdx);
        } else {
          switchCategoryType('E');
        }
        break;
      case 'q':
      case 'Q':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        openQuizModal();
        break;
      case 'h':
      case 'H':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        openModal('modal-help');
        break;
      case 'p':
      case 'P':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        togglePlayAll();
        break;
      case 'm':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.shiftKey) {
          // Shift + m (i.e. 'M') -> Move to Category
          if (currentSettings.isSelectionModeActive) {
            e.preventDefault();
            openCategorySelectorModal(null, 'move');
          }
          return;
        }
        // Lowercase 'm' -> toggle Normal / Hard
        if (currentSettings.isSelectionModeActive) {
          e.preventDefault();
          if (currentSettings.isHard) {
            moveSelectedToNormal();
          } else {
            moveSelectedToHard();
          }
        }
        break;
      case 'M':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (currentSettings.isSelectionModeActive) {
          e.preventDefault();
          openCategorySelectorModal(null, 'move');
        }
        break;
      case 'd':
      case 'D':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        if (currentSettings.isSelectionModeActive) {
          e.preventDefault();
          deleteSelected();
        }
        break;
      case 'a':
      case 'A':
        if (e.ctrlKey) {
          if (currentSettings.isSelectionModeActive) {
            e.preventDefault();
            selectAllWordsInSelectionMode();
          }
          return;
        }
        break;
      case 'i':
      case 'I':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.shiftKey) {
          e.preventDefault();
          const activeW = getActiveWords();
          let targetW = null;
          if (currentSettings.selectedWordIndices && currentSettings.selectedWordIndices.length > 0) {
            const selIdx = currentSettings.selectedWordIndices[0];
            if (selIdx >= 0 && selIdx < activeW.length) {
              targetW = activeW[selIdx];
            }
          }
          if (!targetW && currentSettings.focusedWordIndex >= 0 && currentSettings.focusedWordIndex < activeW.length) {
            targetW = activeW[currentSettings.focusedWordIndex];
          }

          if (targetW) {
            const pointsData = getPointsForWord(targetW);
            if (pointsData && pointsData.length > 0) {
              openPointsInfoModal(pointsData, targetW);
            } else {
              showToast(`No additional notes found for "${targetW.japanese}".`, 'info');
            }
          } else {
            showToast("Please select a word first.", "info");
          }
          return;
        }

        e.preventDefault();
        openModal('modal-import');
        setTimeout(() => {
          const importText = document.getElementById('import-text');
          if (importText) {
            importText.focus();
            importText.select();
          }
        }, 50);
        break;
      case 'c':
      case 'C':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.shiftKey) {
          e.preventDefault();
          copyCurrentLessonCL();
          break;
        }
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (currentSettings.isSelectionModeActive) {
          const btnCopyTo = document.getElementById('btn-copy-to');
          if (btnCopyTo) btnCopyTo.click();
        } else {
          const btnClipboard = document.getElementById('btn-clipboard');
          if (btnClipboard) btnClipboard.click();
        }
        break;
      case 'v':
      case 'V':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.shiftKey) {
          e.preventDefault();
          openImportLessonICLModal();
          break;
        }
        break;
      case 's':
      case 'S':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (currentSettings.isSelectionModeActive) {
          openSimilarGroupSelectorModal();
        } else {
          const modal = document.getElementById('modal-settings');
          if (modal && modal.classList.contains('hidden')) {
            openModal('modal-settings');
          } else {
            closeActiveModal();
          }
        }
        break;
      case 'Enter':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        if (currentSettings.currentLesson === 'Similar Words') {
          e.preventDefault();
          createSimilarWordGroup();
        }
        break;
      case '+':
      case '=':
        if (currentSettings.currentLesson === 'Similar Words') {
          e.preventDefault();
          createSimilarWordGroup();
        }
        break;
      case 't':
      case 'T':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const btnTheme = document.getElementById('theme-toggle');
        if (btnTheme) btnTheme.click();
        break;
      case 'r':
      case 'R':
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        resetCache();
        break;
      case 'k':
      case 'K':
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.shiftKey) {
          e.preventDefault();
          openKanjiReportModal();
          break;
        }
        e.preventDefault();
        openKanjiVocabFilterModal();
        break;
    }
  });
});

let fullscreenKeyboardUnlockTimer = null;
let isEscapeKeyboardLocked = false;

function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement
  );
}

function hasVisibleModalOpen() {
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop && !backdrop.classList.contains('hidden')) return true;
  if (typeof document.querySelectorAll === 'function') {
    const modals = document.querySelectorAll('.modal');
    if (modals && typeof modals.length === 'number') {
      for (let i = 0; i < modals.length; i++) {
        const m = modals[i];
        if (m && m.classList && !m.classList.contains('hidden')) {
          return true;
        }
      }
    }
  }
  return false;
}

function syncFullscreenKeyboardLock() {
  if (fullscreenKeyboardUnlockTimer) {
    clearTimeout(fullscreenKeyboardUnlockTimer);
    fullscreenKeyboardUnlockTimer = null;
  }

  const keyboard = typeof navigator !== 'undefined' ? navigator.keyboard : null;
  if (!keyboard) {
    isEscapeKeyboardLocked = false;
    return;
  }

  if (isFullscreenActive() && hasVisibleModalOpen()) {
    if (!isEscapeKeyboardLocked && typeof keyboard.lock === 'function') {
      try {
        isEscapeKeyboardLocked = true;
        const res = keyboard.lock(['Escape']);
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            isEscapeKeyboardLocked = false;
          });
        }
      } catch (err) {
        isEscapeKeyboardLocked = false;
      }
    }
  } else {
    if (isEscapeKeyboardLocked && typeof keyboard.unlock === 'function') {
      try {
        keyboard.unlock();
      } catch (err) {}
    }
    isEscapeKeyboardLocked = false;
  }
}

function scheduleFullscreenKeyboardUnlock() {
  if (fullscreenKeyboardUnlockTimer) {
    clearTimeout(fullscreenKeyboardUnlockTimer);
    fullscreenKeyboardUnlockTimer = null;
  }
  if (hasVisibleModalOpen()) {
    syncFullscreenKeyboardLock();
    return;
  }
  fullscreenKeyboardUnlockTimer = setTimeout(() => {
    fullscreenKeyboardUnlockTimer = null;
    syncFullscreenKeyboardLock();
  }, 120);
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(evtName => {
    document.addEventListener(evtName, syncFullscreenKeyboardLock);
  });
}

function toggleFullscreen() {
  const docEl = document.documentElement;
  const isFull = isFullscreenActive();

  if (!isFull) {
    const req = docEl.requestFullscreen ||
      docEl.webkitRequestFullscreen ||
      docEl.mozRequestFullScreen ||
      docEl.msRequestFullscreen;
    if (typeof req === 'function') {
      try {
        const res = req.call(docEl);
        if (res && typeof res.then === 'function') {
          res.then(() => syncFullscreenKeyboardLock()).catch(err => console.warn('Fullscreen request failed:', err));
        }
      } catch (err) {
        console.warn('Fullscreen request failed:', err);
      }
    }
  } else {
    const exit = document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (typeof exit === 'function') {
      try {
        const res = exit.call(document);
        if (res && typeof res.then === 'function') {
          res.then(() => syncFullscreenKeyboardLock()).catch(err => console.warn('Exit fullscreen failed:', err));
        }
      } catch (err) {
        console.warn('Exit fullscreen failed:', err);
      }
    }
  }
}

let shiftDigitBuffer = "";
let shiftDigitTimeout = null;
let shiftQActive = false;
let shiftQTimeout = null;

function handleShiftDigit(digit) {
  if (shiftDigitTimeout) {
    clearTimeout(shiftDigitTimeout);
    shiftDigitTimeout = null;
  }
  
  shiftDigitBuffer += digit;
  
  const currentGroup = currentSettings.activeDbGroup || "N5 Lessons";
  let mode = "Lesson";
  if (currentGroup.includes("Extra")) {
    mode = "Extra";
  } else if (currentGroup.includes("Genki")) {
    mode = "Genki";
  }
  
  if (shiftDigitBuffer.length === 2) {
    let num = parseInt(shiftDigitBuffer, 10);
    if (num < 1) num = 1;
    
    switchLessonOrKanjiDirectly(num, mode);
    shiftDigitBuffer = "";
  } else {
    // Wait 450ms for a second digit
    shiftDigitTimeout = setTimeout(() => {
      let num = parseInt(shiftDigitBuffer, 10);
      if (num < 1) num = 1;
      
      switchLessonOrKanjiDirectly(num, mode);
      shiftDigitBuffer = "";
      shiftDigitTimeout = null;
    }, 450);
  }
}

function switchLessonOrKanjiDirectly(num, mode) {
  stopSpeech();
  
  let targetGroup = "";
  let categoryName = "";
  
  const active = currentSettings.activeDbGroup || "N5 Lessons";
  let level = "N5";
  let levelIndex = 0;
  if (active.startsWith("N4")) { level = "N4"; levelIndex = 1; }
  else if (active.startsWith("N3")) { level = "N3"; levelIndex = 2; }
  else if (active.startsWith("N2")) { level = "N2"; levelIndex = 3; }
  else if (active.startsWith("N1")) { level = "N1"; levelIndex = 4; }

  if (num < 1) num = 1;
  
  if (mode === "Extra" || mode === "Lesson") {
    const prefix = mode;
    targetGroup = `${level} ${mode === "Lesson" ? "Lessons" : mode}`;
    let baseStart = levelIndex * 25 + 1; // N5: 1, N4: 26, N3: 51, N2: 76, N1: 101
    let baseEnd = baseStart + 24;        // N5: 25, N4: 50, N3: 75, N2: 100, N1: 125
    let internalNum = num;
    if (num >= baseStart && num <= baseEnd) {
      internalNum = num;
    } else if (num >= 1 && num <= 25) {
      internalNum = (baseStart - 1) + num;
    } else if (num < 1) {
      internalNum = baseStart;
    } else {
      internalNum = baseEnd;
    }
    categoryName = `${prefix} ${String(internalNum).padStart(2, '0')}`;
  } else if (mode === "Genki") {
    const prefix = "Genki";
    targetGroup = `${level} Genki`;
    let min = 1;
    let max = 12;
    if (level === "N4") {
      min = 13;
      max = 23;
    }
    if (num < min) num = min;
    if (num > max) num = max;
    categoryName = `${prefix} ${String(num).padStart(2, '0')}`;
  }
  
  if (currentSettings.multiCategoryConfig) {
    currentSettings.multiCategoryConfig.active = false;
  }
  currentSettings.activeDbGroup = targetGroup;
  currentSettings.currentLesson = categoryName;
  syncOrderModeForCategoryNavigation(categoryName, null);
  currentSettings.focusedWordIndex = -1;
  currentSettings.selectedWordIndices = [];
  
  syncSettingsDropdownsFromActiveGroup();
  
  saveSettings();
  populateLessonsDropdown();
  
  const selectLesson = document.getElementById('select-lesson');
  if (selectLesson) selectLesson.value = categoryName;
  
  renderCards();
  populateQuizSetupLessons();
  
  showToast(`Group set to ${targetGroup}, navigated to ${categoryName}`, 'info');
}
