import type { LlmSettings, CandidateWord, CardVariation, WordUsage } from './types';

// ─── System prompts (moved from API route) ───

const SYSTEM_PROMPT = `You are a Japanese language tutor. The user is learning Japanese (Japanese → English).

Your task: given a Japanese word (kanji or kana), return a JSON object with candidate word entries. Each candidate has multiple usages/meanings.

Format:
{
  "candidates": [
    {
      "word": "食べる",
      "reading": "たべる",
      "jlptLevel": "N5",
      "pitchAccent": "たべる [2]",
      "usages": [
        {
          "meaning": "to eat",
          "partOfSpeech": "v1, transitive",
          "exampleSentence": "毎日朝ごはんを食べる。",
          "exampleReading": "まいにちあさごはんをたべる。",
          "exampleTranslation": "I eat breakfast every day.",
          "nuance": "general, neutral"
        }
      ]
    }
  ]
}

Rules:
- If the input is kana-only, include ALL common kanji forms (e.g. はし → 橋, 箸, 端)
- Include at least 2 usages per word if they exist
- Keep example sentences natural and level-appropriate
- For kana-only queries, return at most 8 candidate words
- For kanji queries, return 1-3 candidate words with all their usages
- Return ONLY valid JSON, no markdown wrapping, no explanation`;

const CARD_SYSTEM_PROMPT = `You are a Japanese language tutor creating Anki flashcards.

Given a Japanese word and its selected meanings, generate 3 different flashcard variations. Each variation should have a different example sentence demonstrating the word.

Format:
{
  "variations": [
    {
      "sentence": "自然な日本語の例文",
      "sentenceReading": "しぜんなにほんごのれいぶん",
      "sentenceTranslation": "A natural Japanese example sentence.",
      "meaning": "to eat",
      "partOfSpeech": "v1, transitive",
      "nuance": "casual",
      "notes": "This is the most common usage in daily conversation."
    }
  ]
}

Rules:
- Generate exactly 3 variations
- Each variation should have a DIFFERENT sentence, showcasing different contexts/registers
- Variation 1: simple, textbook-clear sentence (JLPT N5-N4 level)
- Variation 2: natural, conversational sentence (JLPT N3 level)
- Variation 3: more complex, authentic sentence (JLPT N2-N1 level)
- The meaning and partOfSpeech should be the same across variations (they're the same word)
- nuance and notes can differ per variation
- Return ONLY valid JSON, no markdown wrapping`;

const PASTE_SYSTEM_PROMPT = `You are a Japanese language tutor. The user has pasted a paragraph of Japanese text.

Extract all meaningful Japanese words from the text. For each word, provide:
- The word in its dictionary form (kanji if applicable)
- The reading in kana
- A brief English meaning

Format:
{
  "words": [
    { "word": "食べる", "reading": "たべる", "meaning": "to eat" },
    { "word": "毎日", "reading": "まいにち", "meaning": "every day" }
  ]
}

Rules:
- Skip particles (は, が, を, に, で, へ, と, から, まで, の, も, か, ね, よ)
- Skip common verb endings and conjugations — return the dictionary form
- Skip punctuation
- Return at most 30 words
- Return ONLY valid JSON, no markdown wrapping`;

// ─── LLM client ───

interface LlmCallOptions {
  settings: LlmSettings;
  action: 'lookup' | 'generate-card' | 'paste-extract';
  // lookup
  query?: string;
  // generate-card
  word?: { word: string; reading: string };
  usages?: WordUsage[];
  // paste-extract
  text?: string;
}

/**
 * Call an OpenAI-compatible LLM API directly from the browser.
 * No server proxy needed — the API key lives in IndexedDB anyway.
 */
export async function callLlm(options: LlmCallOptions): Promise<any> {
  const { settings, action } = options;

  let systemPrompt: string;
  let userPrompt: string;

  switch (action) {
    case 'lookup': {
      systemPrompt = SYSTEM_PROMPT;
      userPrompt = `Look up: ${options.query}`;
      break;
    }
    case 'generate-card': {
      systemPrompt = CARD_SYSTEM_PROMPT;
      const usageStr = (options.usages || []).map((u: WordUsage) =>
        `- ${u.meaning} (${u.partOfSpeech})${u.nuance ? ` [${u.nuance}]` : ''}`
      ).join('\n');
      userPrompt = `Word: ${options.word?.word} (${options.word?.reading})\nSelected meanings:\n${usageStr}\n\nGenerate 3 flashcard variations.`;
      break;
    }
    case 'paste-extract': {
      systemPrompt = PASTE_SYSTEM_PROMPT;
      userPrompt = `Extract words from this text:\n\n${options.text}`;
      break;
    }
    default:
      throw new Error(`Unknown action: ${action}`);
  }

  const response = await fetch(settings.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model || 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`LLM API error: ${response.status} — ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('Empty response from LLM');
  }

  // Parse the JSON from the LLM response
  let jsonStr = content.trim();
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
  }

  try {
    return JSON.parse(jsonStr);
  } catch {
    throw new Error('Failed to parse LLM response');
  }
}
