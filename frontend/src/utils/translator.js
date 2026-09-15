import ukToEn from './dicts/uk_to_en.json';
import daToEn from './dicts/da_to_en.json';
import enToDa from './dicts/en_to_da.json';
import enToUk from './dicts/en_to_uk.json';

function stripPunct(s) {
  // preserve Unicode letters and numbers, strip other leading/trailing chars
  return s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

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

export function ukrainianToDanish(text) {
  return text.split(/(\s+)/).map((t) => {
    if (/\s+/.test(t)) return t;
    return translateToken(t, ukToEn, enToDa);
  }).join('');
}

export function danishToUkrainian(text) {
  return text.split(/(\s+)/).map((t) => {
    if (/\s+/.test(t)) return t;
    return translateToken(t, daToEn, enToUk);
  }).join('');
}

export default {
  ukrainianToDanish,
  danishToUkrainian,
};
