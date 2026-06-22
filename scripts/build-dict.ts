/**
 * Script to download JMdict and build a compact dictionary JSON for the browser.
 *
 * JMdict is the primary Japanese-English dictionary used by Jisho.org, Yomichan, etc.
 * We filter to common words (marked with "P" priority tag or JLPT levels) and
 * produce a compact JSON array optimized for client-side search.
 *
 * Usage: npx tsx scripts/build-dict.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import * as https from 'https';
import { XMLParser } from 'fast-xml-parser';

const DICT_URL = 'https://ftp.edrdg.org/pub/Nihongo/JMdict_e.gz';
const DICT_GZ = path.join(__dirname, 'JMdict_e.gz');
const DICT_XML = path.join(__dirname, 'JMdict_e');
const OUTPUT = path.join(__dirname, '..', 'public', 'dict.json');

// JLPT word lists (approximate, from various sources)
// These are the most common words learners encounter
const JLPT_WORDS = new Set<string>();

// We'll use a simpler approach: include entries with "P" (common) tag
// or with specific frequency markers

interface DictWord {
  w: string;  // word (kanji)
  r: string;  // reading (kana)
  m: string;  // meanings joined by ;
  p: string;  // parts of speech joined by ;
  l?: string; // JLPT level
}

function download(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const proto = url.startsWith('https') ? https : http;
    proto.get(url, (response) => {
      // Handle redirects
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          file.close();
          fs.unlinkSync(dest);
          download(redirectUrl, dest).then(resolve).catch(reject);
          return;
        }
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

function gunzip(src: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const zlib = require('zlib');
    const inp = fs.createReadStream(src);
    const out = fs.createWriteStream(dest);
    inp.pipe(zlib.createGunzip()).pipe(out);
    out.on('finish', resolve);
    out.on('error', reject);
  });
}

async function main() {
  console.log('Downloading JMdict...');
  if (!fs.existsSync(DICT_GZ)) {
    await download(DICT_URL, DICT_GZ);
    console.log('Downloaded.');
  } else {
    console.log('Already downloaded.');
  }

  console.log('Decompressing...');
  if (!fs.existsSync(DICT_XML)) {
    await gunzip(DICT_GZ, DICT_XML);
    console.log('Decompressed.');
  } else {
    console.log('Already decompressed.');
  }

  console.log('Parsing XML...');
  const xml = fs.readFileSync(DICT_XML, 'utf-8');
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    isArray: (name: string) => ['entry', 'k_ele', 'r_ele', 'sense', 'gloss', 'pos', 'misc', 'dial', 'field', 'ke_pri', 're_pri'].includes(name),
    processEntities: false,
    removeNSPrefix: true,
  });
  const result = parser.parse(xml);
  const entries = result.JMdict.entry;
  console.log(`Total entries: ${entries.length}`);

  const words: DictWord[] = [];
  let skippedNoReading = 0;
  let skippedRare = 0;

  for (const entry of entries) {
    const kEles = entry.k_ele || [];
    const rEles = entry.r_ele || [];
    const senses = entry.sense || [];

    if (rEles.length === 0) {
      skippedNoReading++;
      continue;
    }

    // Check if this is a "common" word (has "P" priority tag)
    let isCommon = false;
    for (const k of kEles) {
      const pri = k.ke_pri || [];
      if (pri.includes('P') || pri.includes('ichi1') || pri.includes('news1') || pri.includes('spec1')) {
        isCommon = true;
        break;
      }
    }
    for (const r of rEles) {
      const pri = r.re_pri || [];
      if (pri.includes('P') || pri.includes('ichi1') || pri.includes('news1') || pri.includes('spec1')) {
        isCommon = true;
        break;
      }
    }

    // Also include if any sense has a JLPT-related field or is marked common
    for (const sense of senses) {
      const misc = sense.misc || [];
      if (misc.some((m: string) => m === 'P' || m.includes('jlpt'))) {
        isCommon = true;
        break;
      }
    }

    if (!isCommon) {
      skippedRare++;
      continue;
    }

    // Get the primary kanji form (first k_ele) or use reading
    const word = kEles.length > 0 ? kEles[0].keb : rEles[0].reb;
    const reading = rEles[0].reb;

    // Collect meanings (English glosses)
    const meanings: string[] = [];
    const posSet = new Set<string>();

    for (const sense of senses) {
      const glosses = sense.gloss || [];
      const pos = sense.pos || [];

      for (const g of glosses) {
        if (typeof g === 'string') {
          meanings.push(g);
        } else if (g && typeof g === 'object' && g['#text']) {
          meanings.push(g['#text']);
        }
      }
      for (const p of pos) {
        posSet.add(p);
      }
    }

    // Deduplicate meanings, keep first 5
    const uniqueMeanings = [...new Set(meanings)].slice(0, 5);

    if (uniqueMeanings.length === 0) continue;

    words.push({
      w: word,
      r: reading,
      m: uniqueMeanings.join('; '),
      p: [...posSet].join('; '),
    });
  }

  console.log(`Filtered: ${words.length} common words`);
  console.log(`Skipped: ${skippedNoReading} (no reading), ${skippedRare} (rare)`);

  // Write compact JSON
  fs.writeFileSync(OUTPUT, JSON.stringify(words));
  const size = fs.statSync(OUTPUT).size;
  console.log(`Written to ${OUTPUT} (${(size / 1024).toFixed(1)} KB)`);

  // Clean up temp files
  fs.unlinkSync(DICT_GZ);
  fs.unlinkSync(DICT_XML);
  console.log('Cleaned up temp files.');
}

main().catch(console.error);
