const fs = require('fs');
const vm = require('vm');

const ultimateJs = fs.readFileSync('japanese-n5-vocab/Ultimate.js', 'utf8').replace('const allUltimateWords = {};', 'allUltimateWords = {};');
const context = {};
vm.createContext(context);
vm.runInContext(ultimateJs, context);
const uDb = context.allUltimateWords;

console.log("Total categories in uDb:", Object.keys(uDb).length);

// Calculate Main and Dumps partitions
// By default, categories are Main unless in Dumps
let ultMainCount = 0;
let ultDumpsCount = 0;
for (const k in uDb) {
  if (k === "Search Results" || k === "Search Results - Hard" || k === "Show All Words" || k === "Same Meaning" || k === "Same Romaji" || k === "Similar Words" || k === "Multi-Category View") continue;
  const count = uDb[k] ? uDb[k].length : 0;
  ultMainCount += count;
}
console.log("Total words in uDb (Main):", ultMainCount);

// Collect non-hard categories
const cats = [];
for (const k in uDb) {
  if (k.endsWith(" - Hard")) continue;
  cats.push(k);
}
cats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
console.log("Categories count:", cats.length);
console.log("First 5 categories:", cats.slice(0, 5));

// Test for first category
const firstCat = cats[0];
let left0 = 0;
for (let i = 0; i < 0; i++) {
  const c = cats[i];
  left0 += (uDb[c] ? uDb[c].length : 0) + (uDb[c + " - Hard"] ? uDb[c + " - Hard"].length : 0);
}
console.log(`At category 0 (${firstCat}): Left = ${left0}, Remaining = ${ultMainCount - left0}, Format: ${left0}/${ultMainCount - left0}`);

// Test for category 1
const cat1 = cats[1];
let left1 = 0;
for (let i = 0; i < 1; i++) {
  const c = cats[i];
  left1 += (uDb[c] ? uDb[c].length : 0) + (uDb[c + " - Hard"] ? uDb[c + " - Hard"].length : 0);
}
console.log(`At category 1 (${cat1}): Left = ${left1}, Remaining = ${ultMainCount - left1}, Format: ${left1}/${ultMainCount - left1}`);

// Test for category 2
const cat2 = cats[2];
let left2 = 0;
for (let i = 0; i < 2; i++) {
  const c = cats[i];
  left2 += (uDb[c] ? uDb[c].length : 0) + (uDb[c + " - Hard"] ? uDb[c + " - Hard"].length : 0);
}
console.log(`At category 2 (${cat2}): Left = ${left2}, Remaining = ${ultMainCount - left2}, Format: ${left2}/${ultMainCount - left2}`);

// Test for last category
const lastIdx = cats.length - 1;
const lastCat = cats[lastIdx];
let leftLast = 0;
for (let i = 0; i < lastIdx; i++) {
  const c = cats[i];
  leftLast += (uDb[c] ? uDb[c].length : 0) + (uDb[c + " - Hard"] ? uDb[c + " - Hard"].length : 0);
}
console.log(`At last category (${lastCat}): Left = ${leftLast}, Remaining = ${ultMainCount - leftLast}, Format: ${leftLast}/${ultMainCount - leftLast}`);
