const fs = require('fs');
const path = require('path');
const readline = require('readline');

function normalize(s) {
  if (!s) return '';
  return s
    .toString()
    .replace(/\s+/g, ' ')
    .replace(/\s*\(.+?\)\s*/g, '')
    .trim()
    .toLowerCase();
}

async function buildMap(inputPath, outPath) {
  return new Promise((resolve, reject) => {
    const map = Object.create(null);
    const rl = readline.createInterface({ input: fs.createReadStream(inputPath), crlfDelay: Infinity });
    rl.on('line', (line) => {
      if (!line) return;
      try {
        const obj = JSON.parse(line);
        const word = obj.word || obj.title || obj.page || obj["_id"];
        if (!word) return;
        const glossSet = new Set();
        const senses = obj.senses || [];
        for (const s of senses) {
          if (Array.isArray(s.glosses)) {
            for (const g of s.glosses) glossSet.add(normalize(g));
          }
          if (Array.isArray(s.raw_glosses)) {
            for (const g of s.raw_glosses) glossSet.add(normalize(g));
          }
          if (Array.isArray(s.examples)) {
            for (const ex of s.examples) {
              if (ex.english) glossSet.add(normalize(ex.english));
              if (ex.translation) glossSet.add(normalize(ex.translation));
            }
          }
        }
        // fallback: try top-level translations or english fields
        if (Array.isArray(obj.translations)) {
          for (const t of obj.translations) glossSet.add(normalize(t));
        }
        if (obj.translation) glossSet.add(normalize(obj.translation));

        const glosses = Array.from(glossSet).filter(Boolean);
        if (glosses.length) {
          map[word] = glosses;
        }
      } catch (err) {
        // ignore parse errors for malformed lines
      }
    });
    rl.on('close', () => {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(map, null, 2));
      resolve(map);
    });
    rl.on('error', reject);
  });
}

function invertMap(wordToEn) {
  const enToWords = Object.create(null);
  for (const [word, glosses] of Object.entries(wordToEn)) {
    for (const g of glosses) {
      if (!g) continue;
      enToWords[g] = enToWords[g] || [];
      enToWords[g].push(word);
    }
  }
  return enToWords;
}

async function main() {
  const repoRoot = path.resolve(__dirname, '..');
  const ukJsonl = path.join(repoRoot, 'frontend', 'src', 'utils', 'kaikki.org-dictionary-Ukrainian.jsonl');
  const daJsonl = path.join(repoRoot, 'frontend', 'src', 'utils', 'kaikki.org-dictionary-Danish-words.jsonl');
  const outDir = path.join(repoRoot, 'frontend', 'src', 'utils', 'dicts');

  console.log('Building Ukrainian -> English map...');
  const uk = await buildMap(ukJsonl, path.join(outDir, 'uk_to_en.json'));
  console.log('Ukrainian entries:', Object.keys(uk).length);

  console.log('Building Danish -> English map...');
  const da = await buildMap(daJsonl, path.join(outDir, 'da_to_en.json'));
  console.log('Danish entries:', Object.keys(da).length);

  console.log('Inverting maps to English -> Danish/Ukrainian...');
  const enToDa = invertMap(da);
  const enToUk = invertMap(uk);
  fs.writeFileSync(path.join(outDir, 'en_to_da.json'), JSON.stringify(enToDa, null, 2));
  fs.writeFileSync(path.join(outDir, 'en_to_uk.json'), JSON.stringify(enToUk, null, 2));

  console.log('Wrote maps to', outDir);
}

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
