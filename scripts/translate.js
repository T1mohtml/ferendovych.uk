#!/usr/bin/env node
const path = require('path');

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('Usage: node scripts/translate.js <direction> <text>');
  console.error('Directions: uk->da, da->uk');
  process.exit(2);
}
const [direction, ...rest] = args;
const text = rest.join(' ');

const dictsDir = path.join(__dirname, '..', 'frontend', 'src', 'utils', 'dicts');
try {
  const ukToEn = require(path.join(dictsDir, 'uk_to_en.json'));
  const daToEn = require(path.join(dictsDir, 'da_to_en.json'));
  const enToDa = require(path.join(dictsDir, 'en_to_da.json'));
  const enToUk = require(path.join(dictsDir, 'en_to_uk.json'));

  function stripPunct(s) { return s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }
  function translateToken(token, srcMap, enToTarget) {
    const key = stripPunct(token).trim();
    if (!key) return token;
    const direct = srcMap[key] || srcMap[key.toLowerCase()];
    if (direct && direct.length) {
      const en = direct[0];
      const targets = enToTarget[en];
      if (targets && targets.length) return targets[0];
      return en;
    }
    return token;
  }

  function translate(text, srcMap, enToTarget) {
    return text.split(/(\s+)/).map((t) => {
      if (/\s+/.test(t)) return t;
      return translateToken(t, srcMap, enToTarget);
    }).join('');
  }

  if (direction === 'uk->da') {
    console.log(translate(text, ukToEn, enToDa));
  } else if (direction === 'da->uk') {
    console.log(translate(text, daToEn, enToUk));
  } else {
    console.error('Unknown direction:', direction);
    process.exit(2);
  }
} catch (err) {
  console.error('Error loading dictionaries. Did you run scripts/build-dicts.js?');
  console.error(err && err.message ? err.message : err);
  process.exit(1);
}
