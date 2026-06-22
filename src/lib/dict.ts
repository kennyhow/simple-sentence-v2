import type { DictEntry } from './types';

let dict: DictEntry[] | null = null;
let dictPromise: Promise<DictEntry[]> | null = null;

/**
 * Load the dictionary JSON. Cached after first load.
 */
export async function loadDict(): Promise<DictEntry[]> {
  if (dict) return dict;
  if (dictPromise) return dictPromise;

  dictPromise = fetch('/dict.json')
    .then(r => r.json())
    .then((raw: Array<{ w: string; r: string; m: string; p: string; l?: string }>) => {
      dict = raw.map(e => ({
        id: 0, // not used for static dict
        word: e.w,
        reading: e.r,
        meanings: e.m.split('; '),
        partsOfSpeech: e.p.split('; '),
        jlptLevel: e.l,
      }));
      return dict;
    });

  return dictPromise;
}

/**
 * Search the dictionary for entries matching the query.
 * Matches against word (kanji), reading (kana), and meanings.
 */
export async function searchDict(query: string): Promise<DictEntry[]> {
  const entries = await loadDict();
  const q = query.trim().toLowerCase();
  if (!q) return [];

  // Exact match first, then prefix, then contains
  const exact: DictEntry[] = [];
  const prefix: DictEntry[] = [];
  const contains: DictEntry[] = [];

  for (const e of entries) {
    const wordLower = e.word.toLowerCase();
    const readingLower = e.reading.toLowerCase();

    if (wordLower === q || readingLower === q) {
      exact.push(e);
    } else if (wordLower.startsWith(q) || readingLower.startsWith(q)) {
      prefix.push(e);
    } else if (wordLower.includes(q) || readingLower.includes(q) || e.meanings.some(m => m.toLowerCase().includes(q))) {
      contains.push(e);
    }
  }

  // Deduplicate by word+reading
  const seen = new Set<string>();
  const result: DictEntry[] = [];

  for (const e of [...exact, ...prefix, ...contains]) {
    const key = `${e.word}|${e.reading}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(e);
    }
  }

  return result.slice(0, 20);
}

/**
 * Look up a specific word by exact match on word or reading.
 */
export async function lookupExact(query: string): Promise<DictEntry | null> {
  const entries = await loadDict();
  const q = query.trim();

  for (const e of entries) {
    if (e.word === q || e.reading === q) return e;
  }
  return null;
}
